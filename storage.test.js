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

const [fsHost, fsPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const [stHost, stPortStr] = (
  process.env.FIREBASE_STORAGE_EMULATOR_HOST || "127.0.0.1:9199"
).split(":");

before(async () => {
  const firestoreRules = fs.readFileSync("./firestore.rules", "utf8");
  const storageRules = fs.readFileSync("./storage.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: firestoreRules,
      host: fsHost,
      port: parseInt(fsPortStr, 10),
    },
    storage: {
      rules: storageRules,
      host: stHost,
      port: parseInt(stPortStr, 10),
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
    await testEnv.clearStorage();
  }
});

function sampleJpegBuffer(bytes = 1024) {
  return Buffer.alloc(bytes, 0x41);
}

test("Unauthenticated users cannot upload or read any Firebase Storage paths", async () => {
  const unauthStorage = testEnv.unauthenticatedContext().storage();
  await assertFails(
    unauthStorage
      .ref(`complaints/${CITIZEN_A_UID}/comp_1/evidence_1.jpg`)
      .put(sampleJpegBuffer(), { contentType: "image/jpeg" })
  );
  await assertFails(
    unauthStorage.ref(`resolutions/comp_1/proof_1.jpg`).getDownloadURL()
  );
});

test("Citizen can upload own complaint evidence image, but cannot spoof another UID or arbitrary paths", async () => {
  const aliceStorage = testEnv.authenticatedContext(CITIZEN_A_UID).storage();

  // Valid upload to own path
  await assertSucceeds(
    aliceStorage
      .ref(`complaints/${CITIZEN_A_UID}/comp_1/evidence_1.jpg`)
      .put(sampleJpegBuffer(2048), { contentType: "image/jpeg" })
  );

  // Authenticated read succeeds
  const bobStorage = testEnv.authenticatedContext(CITIZEN_B_UID).storage();
  await assertSucceeds(
    bobStorage
      .ref(`complaints/${CITIZEN_A_UID}/comp_1/evidence_1.jpg`)
      .getDownloadURL()
  );

  // Citizen B CANNOT upload into Citizen A's folder
  await assertFails(
    bobStorage
      .ref(`complaints/${CITIZEN_A_UID}/comp_1/spoof.jpg`)
      .put(sampleJpegBuffer(), { contentType: "image/jpeg" })
  );

  // Citizen CANNOT upload to arbitrary root paths
  await assertFails(
    aliceStorage
      .ref("public/arbitrary.jpg")
      .put(sampleJpegBuffer(), { contentType: "image/jpeg" })
  );
});

test("Storage enforces image MIME type and 5 MB max size", async () => {
  const aliceStorage = testEnv.authenticatedContext(CITIZEN_A_UID).storage();

  // Non-image contentType MUST fail
  await assertFails(
    aliceStorage
      .ref(`complaints/${CITIZEN_A_UID}/comp_1/payload.exe`)
      .put(sampleJpegBuffer(512), { contentType: "application/octet-stream" })
  );

  // Oversized (> 5 MB) image MUST fail
  const oversized = Buffer.alloc(5 * 1024 * 1024 + 100, 0x42);
  await assertFails(
    aliceStorage
      .ref(`complaints/${CITIZEN_A_UID}/comp_1/huge.jpg`)
      .put(oversized, { contentType: "image/jpeg" })
  );
});

test("Only verified admin can upload or delete resolution proof photos", async () => {
  const aliceStorage = testEnv.authenticatedContext(CITIZEN_A_UID).storage();
  const adminStorage = testEnv
    .authenticatedContext(ADMIN_UID, { admin: true })
    .storage();

  // Citizen CANNOT upload to /resolutions/
  await assertFails(
    aliceStorage
      .ref("resolutions/comp_1/proof_1.jpg")
      .put(sampleJpegBuffer(), { contentType: "image/jpeg" })
  );

  // Admin with custom claim can upload resolution proof photo
  await assertSucceeds(
    adminStorage
      .ref("resolutions/comp_1/proof_1.jpg")
      .put(sampleJpegBuffer(2048), { contentType: "image/jpeg" })
  );

  // Citizen CANNOT delete admin resolution proof
  await assertFails(
    aliceStorage.ref("resolutions/comp_1/proof_1.jpg").delete()
  );
});
