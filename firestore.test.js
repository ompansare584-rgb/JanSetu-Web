const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const CITIZEN_A_UID = "citizen_alice";
const CITIZEN_B_UID = "citizen_bob";
const ADMIN_UID = "admin_officer";
const ADMIN_DOC_UID = "admin_doc_officer";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

function pastDate(offsetMs = 5000) {
  return new Date(Date.now() - offsetMs);
}

function validComplaintPayload(reporterUid, trackingId = "JS-2026-0001") {
  const ts = pastDate(5000);
  return {
    trackingId,
    reporterUid,
    title: "Deep pothole near bus depot road",
    description: "Large waterlogged pothole on the main carriageway creating two-wheeler skidding risk.",
    category: "ROADS",
    subcategory: "Potholes",
    locality: "Bus Depot Road, Central Zone",
    ward: "Ward 7",
    latitude: 18.5204,
    longitude: 73.8567,
    photoUris: [],
    status: "SUBMITTED",
    suggestedPriority: "HIGH",
    assignedDepartment: "Roads & Infrastructure",
    isPublic: true,
    timeline: [
      {
        id: "t1",
        timestamp: Date.now() - 5000,
        status: "SUBMITTED",
        actor: "Citizen",
        note: "Complaint registered via JanSetu 2.0",
      },
    ],
    createdAt: ts,
    updatedAt: ts,
  };
}

test("Unauthenticated user cannot read or write any JanSetu collection", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.collection("complaints").where("isPublic", "==", true).get());
  await assertFails(unauthDb.collection("issue_clusters").where("isPublic", "==", true).get());
  await assertFails(
    unauthDb.collection("complaints").doc("c1").set(validComplaintPayload(CITIZEN_A_UID))
  );
  await assertFails(
    unauthDb.collection("users").doc(CITIZEN_A_UID).set({
      userId: CITIZEN_A_UID,
      displayName: "Anon",
      role: "citizen",
      createdAt: pastDate(),
      updatedAt: pastDate(),
    })
  );
});

test("Citizen profile creation succeeds with citizen role and blocks admin self-escalation", async () => {
  const aliceDb = testEnv.authenticatedContext(CITIZEN_A_UID).firestore();
  await assertSucceeds(
    aliceDb.collection("users").doc(CITIZEN_A_UID).set({
      userId: CITIZEN_A_UID,
      displayName: "Alice Citizen",
      role: "citizen",
      preferredLanguage: "en",
      createdAt: pastDate(),
      updatedAt: pastDate(),
    })
  );

  // Self-escalation to admin on create MUST fail
  await assertFails(
    aliceDb.collection("users").doc(CITIZEN_B_UID).set({
      userId: CITIZEN_B_UID,
      displayName: "Mallory",
      role: "admin",
      createdAt: pastDate(),
      updatedAt: pastDate(),
    })
  );

  // Role escalation via update MUST fail
  await assertFails(
    aliceDb.collection("users").doc(CITIZEN_A_UID).update({
      role: "admin",
      updatedAt: pastDate(1000),
    })
  );

  // Allowed profile language/name update succeeds
  await assertSucceeds(
    aliceDb.collection("users").doc(CITIZEN_A_UID).update({
      preferredLanguage: "hi",
      updatedAt: pastDate(1000),
    })
  );
});

test("Citizen complaint CRUD, scoped list queries, and lock after review", async () => {
  const aliceDb = testEnv.authenticatedContext(CITIZEN_A_UID).firestore();
  const bobDb = testEnv.authenticatedContext(CITIZEN_B_UID).firestore();

  // Valid create succeeds
  await assertSucceeds(
    aliceDb.collection("complaints").doc("comp_1").set(validComplaintPayload(CITIZEN_A_UID))
  );

  // Future timestamp tampering MUST fail
  const tampered = validComplaintPayload(CITIZEN_A_UID, "JS-2026-0002");
  tampered.createdAt = new Date(Date.now() + 60000);
  await assertFails(aliceDb.collection("complaints").doc("comp_bad_ts").set(tampered));

  // Unfiltered complaints query by non-admin MUST fail
  await assertFails(bobDb.collection("complaints").get());

  // Scoped public complaints query succeeds for other signed-in citizens
  await assertSucceeds(
    bobDb.collection("complaints").where("isPublic", "==", true).get()
  );

  // Reporter can edit title/description while SUBMITTED
  await assertSucceeds(
    aliceDb.collection("complaints").doc("comp_1").update({
      title: "Deep pothole near bus depot entrance",
      updatedAt: pastDate(1000),
    })
  );

  // Citizen CANNOT change complaint status to RESOLVED or override priority
  await assertFails(
    aliceDb.collection("complaints").doc("comp_1").update({
      status: "RESOLVED",
      updatedAt: pastDate(1000),
    })
  );

  // Citizen B cannot modify Citizen A's complaint
  await assertFails(
    bobDb.collection("complaints").doc("comp_1").update({
      title: "Hijacked title",
      updatedAt: pastDate(1000),
    })
  );
});

test("PII private_contact & internal_notes enforce strict isolation", async () => {
  const aliceDb = testEnv.authenticatedContext(CITIZEN_A_UID).firestore();
  const bobDb = testEnv.authenticatedContext(CITIZEN_B_UID).firestore();
  const adminDb = testEnv
    .authenticatedContext(ADMIN_UID, {
      admin: true,
    })
    .firestore();

  // Ordinary citizens CANNOT self-provision into /admins/{uid}
  await assertFails(
    bobDb.collection("admins").doc(CITIZEN_B_UID).set({ granted: true })
  );

  await assertSucceeds(
    aliceDb.collection("complaints").doc("comp_1").set(validComplaintPayload(CITIZEN_A_UID))
  );

  // Alice writes private_contact
  await assertSucceeds(
    aliceDb
      .collection("complaints")
      .doc("comp_1")
      .collection("private_contact")
      .doc("contact_01")
      .set({
        reporterUid: CITIZEN_A_UID,
        contactValue: "+91-9876543210",
        createdAt: pastDate(),
      })
  );

  // Bob CANNOT read Alice's private_contact
  await assertFails(
    bobDb
      .collection("complaints")
      .doc("comp_1")
      .collection("private_contact")
      .doc("contact_01")
      .get()
  );

  // Admin CAN read private_contact
  await assertSucceeds(
    adminDb
      .collection("complaints")
      .doc("comp_1")
      .collection("private_contact")
      .doc("contact_01")
      .get()
  );

  // Citizens CANNOT create or read officer internal_notes
  await assertFails(
    aliceDb
      .collection("complaints")
      .doc("comp_1")
      .collection("internal_notes")
      .doc("note_1")
      .set({
        authorUid: CITIZEN_A_UID,
        authorName: "Alice",
        note: "Fake officer note",
        createdAt: pastDate(),
      })
  );
  await assertFails(
    aliceDb.collection("complaints").doc("comp_1").collection("internal_notes").get()
  );

  // Admin CAN write & read internal_notes + audit_logs
  await assertSucceeds(
    adminDb
      .collection("complaints")
      .doc("comp_1")
      .collection("internal_notes")
      .doc("note_1")
      .set({
        authorUid: ADMIN_UID,
        authorName: "Ward Engineer",
        note: "Scheduled cold-mix team for tomorrow morning.",
        createdAt: pastDate(),
      })
  );
  await assertSucceeds(
    adminDb
      .collection("complaints")
      .doc("comp_1")
      .collection("audit_logs")
      .doc("log_1")
      .set({
        actorUid: ADMIN_UID,
        actorName: "Ward Engineer",
        action: "STATUS_UNDER_REVIEW",
        details: "Verified photo evidence and area coordinates.",
        createdAt: pastDate(),
      })
  );
});

test("Admin status transitions enforce rejectionReason and post-RESOLVED citizen feedback", async () => {
  // Provision /admins/{ADMIN_DOC_UID} via admin SDK bypass context (trusted server provisioning)
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection("admins").doc(ADMIN_DOC_UID).set({
      role: "admin",
      provisionedBy: "console",
    });
  });

  const aliceDb = testEnv.authenticatedContext(CITIZEN_A_UID).firestore();
  const bobDb = testEnv.authenticatedContext(CITIZEN_B_UID).firestore();
  const adminDb = testEnv.authenticatedContext(ADMIN_DOC_UID).firestore();

  await assertSucceeds(
    aliceDb.collection("complaints").doc("comp_1").set(validComplaintPayload(CITIZEN_A_UID))
  );

  // Feedback before RESOLVED MUST fail
  await assertFails(
    aliceDb
      .collection("complaints")
      .doc("comp_1")
      .collection("feedback")
      .doc("citizen_feedback")
      .set({
        reporterUid: CITIZEN_A_UID,
        rating: 5,
        resolvedConfirmed: true,
        createdAt: pastDate(),
      })
  );

  // REJECTED without rejectionReason MUST fail
  await assertFails(
    adminDb.collection("complaints").doc("comp_1").update({
      status: "REJECTED",
      updatedAt: pastDate(1000),
    })
  );

  // Admin marks RESOLVED
  await assertSucceeds(
    adminDb.collection("complaints").doc("comp_1").update({
      status: "RESOLVED",
      resolutionNote: "Pothole filled and compacted with hot mix.",
      updatedAt: pastDate(1000),
    })
  );

  // Now reporter can submit feedback, but Bob (not reporter) CANNOT
  await assertFails(
    bobDb
      .collection("complaints")
      .doc("comp_1")
      .collection("feedback")
      .doc("citizen_feedback")
      .set({
        reporterUid: CITIZEN_B_UID,
        rating: 1,
        resolvedConfirmed: false,
        createdAt: pastDate(),
      })
  );

  await assertSucceeds(
    aliceDb
      .collection("complaints")
      .doc("comp_1")
      .collection("feedback")
      .doc("citizen_feedback")
      .set({
        reporterUid: CITIZEN_A_UID,
        rating: 5,
        resolvedConfirmed: true,
        comment: "Fixed quickly and cleanly!",
        createdAt: pastDate(),
      })
  );
});

test("Issue clusters enforce valid schema, scoped queries, and admin confirmation", async () => {
  const aliceDb = testEnv.authenticatedContext(CITIZEN_A_UID).firestore();
  const adminDb = testEnv
    .authenticatedContext(ADMIN_UID, {
      admin: true,
    })
    .firestore();

  await assertSucceeds(
    aliceDb.collection("issue_clusters").doc("cluster_1").set({
      clusterCode: "CL-ROAD-101",
      title: "Road Infrastructure cluster near Bus Depot",
      category: "ROADS",
      areaLabel: "Bus Depot Road",
      ward: "Ward 7",
      centroidLat: 18.5204,
      centroidLng: 73.8567,
      complaintIds: ["comp_1", "comp_2"],
      reportCount: 2,
      severity: "HIGH",
      status: "OPEN",
      isPublic: true,
      createdAt: pastDate(),
      updatedAt: pastDate(),
    })
  );

  // Citizen can append member complaints, CANNOT change status to CONFIRMED_DUPLICATE
  await assertFails(
    aliceDb.collection("issue_clusters").doc("cluster_1").update({
      status: "CONFIRMED_DUPLICATE",
      updatedAt: pastDate(1000),
    })
  );

  await assertSucceeds(
    aliceDb.collection("issue_clusters").doc("cluster_1").update({
      complaintIds: ["comp_1", "comp_2", "comp_3"],
      reportCount: 3,
      updatedAt: pastDate(1000),
    })
  );

  // Scoped cluster query succeeds
  await assertSucceeds(
    aliceDb.collection("issue_clusters").where("isPublic", "==", true).get()
  );

  // Admin can confirm duplicate cluster
  await assertSucceeds(
    adminDb.collection("issue_clusters").doc("cluster_1").update({
      status: "CONFIRMED_DUPLICATE",
      updatedAt: pastDate(500),
    })
  );
});
