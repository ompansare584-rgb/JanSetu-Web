#!/bin/sh
set -eu

PORT_VALUE="${PORT:-8080}"
sed -i "s/listen 8080;/listen ${PORT_VALUE};/g" /etc/nginx/conf.d/default.conf

escape_js() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

cat <<EOF > /usr/share/nginx/html/env-config.js
window.__JANSETU_ENV__ = {
  VITE_FIREBASE_API_KEY: "$(escape_js "${VITE_FIREBASE_API_KEY:-}")",
  VITE_FIREBASE_AUTH_DOMAIN: "$(escape_js "${VITE_FIREBASE_AUTH_DOMAIN:-}")",
  VITE_FIREBASE_PROJECT_ID: "$(escape_js "${VITE_FIREBASE_PROJECT_ID:-}")",
  VITE_FIREBASE_STORAGE_BUCKET: "$(escape_js "${VITE_FIREBASE_STORAGE_BUCKET:-}")",
  VITE_FIREBASE_MESSAGING_SENDER_ID: "$(escape_js "${VITE_FIREBASE_MESSAGING_SENDER_ID:-}")",
  VITE_FIREBASE_APP_ID: "$(escape_js "${VITE_FIREBASE_APP_ID:-}")",
  VITE_FIREBASE_DATABASE_ID: "$(escape_js "${VITE_FIREBASE_DATABASE_ID:-}")",
  VITE_FIREBASE_RECAPTCHA_SITE_KEY: "$(escape_js "${VITE_FIREBASE_RECAPTCHA_SITE_KEY:-}")",
  VITE_FIREBASE_APPCHECK_DEBUG_TOKEN: "$(escape_js "${VITE_FIREBASE_APPCHECK_DEBUG_TOKEN:-}")"
};
EOF

exec nginx -g "daemon off;"
