#!/usr/bin/env bash
# Publica Banco Monopoly en tu proyecto de Firebase, de principio a fin:
#   1. Inicia sesión en Firebase (si hace falta)
#   2. Crea la app web y el sitio de Hosting (si no existen)
#   3. Crea la base de datos Firestore (si no existe)
#   4. Activa el inicio de sesión anónimo
#   5. Compila la app y publica Hosting + reglas de seguridad
#   6. Verifica que todo quedó funcionando
#
# Uso:  bash scripts/publicar.sh ID-DE-TU-PROYECTO [ubicacion-firestore]
# Ej.:  bash scripts/publicar.sh banco-monopoly-1a2b3
set -euo pipefail

PROJECT="${1:-}"
LOCATION="${2:-nam5}"

azul() { printf '\n\033[1;34m▶ %s\033[0m\n' "$*"; }
ok() { printf '\033[1;32m✔ %s\033[0m\n' "$*"; }
aviso() { printf '\033[1;33m⚠ %s\033[0m\n' "$*"; }
error() { printf '\n\033[1;31m✖ %s\033[0m\n' "$*"; exit 1; }

if [ -z "$PROJECT" ]; then
  error "Falta el ID del proyecto. Uso: bash scripts/publicar.sh ID-DE-TU-PROYECTO"
fi

cd "$(dirname "$0")/.."

# --- Node.js (Vite necesita Node 20.19 o más nuevo) -------------------------
node_ok() {
  command -v node >/dev/null 2>&1 &&
    node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=12)||(a===20&&b>=19)?0:1)'
}
if ! node_ok; then
  azul "Instalando una versión reciente de Node.js…"
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [ ! -s "$NVM_DIR/nvm.sh" ]; then
    curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
  fi
  # shellcheck disable=SC1091
  . "$NVM_DIR/nvm.sh"
  nvm install 22 >/dev/null
  nvm use 22 >/dev/null
fi
ok "Node.js $(node -v)"

if [ ! -d node_modules ]; then
  azul "Instalando dependencias (tarda un par de minutos la primera vez)…"
  npm install --no-audit --no-fund
fi

FB=(npx --no-install firebase)
fb() { "${FB[@]}" "$@" --project "$PROJECT"; }

# Saca un campo de un JSON leído por stdin, p. ej.: json 'r.result[0].appId'
json() {
  EXPR="$1" node -e '
    let s = "";
    process.stdin.on("data", (d) => (s += d)).on("end", () => {
      try {
        const v = new Function("r", "return (" + process.env.EXPR + ")")(JSON.parse(s));
        process.stdout.write(v == null ? "" : String(v));
      } catch {}
    });'
}

# --- 1. Sesión ---------------------------------------------------------------
azul "Comprobando la sesión de Firebase…"
if ! "${FB[@]}" projects:list >/dev/null 2>&1; then
  echo "Se abrirá un enlace: ábrelo, elige tu cuenta de Google, acepta,"
  echo "copia el código que te muestre y pégalo aquí."
  "${FB[@]}" login --no-localhost
fi
FOUND="$("${FB[@]}" projects:list --json 2>/dev/null | json "(r.result||[]).some(p => p.projectId === '$PROJECT') ? 'si' : ''")"
if [ "$FOUND" != si ]; then
  error "Tu cuenta no tiene acceso al proyecto \"$PROJECT\". Revisa el ID en la consola de Firebase (Configuración del proyecto → ID del proyecto)."
fi
ok "Sesión iniciada y proyecto encontrado: $PROJECT"

# --- 2. App web y sitio de Hosting --------------------------------------------
azul "Revisando la app web…"
APP_ID="$(fb apps:list WEB --json 2>/dev/null | json 'r.result&&r.result[0]&&r.result[0].appId')"
if [ -z "$APP_ID" ]; then
  fb apps:create WEB banco-web >/dev/null
  APP_ID="$(fb apps:list WEB --json | json 'r.result[0].appId')"
fi
[ -n "$APP_ID" ] || error "No se pudo crear la app web."
ok "App web: $APP_ID"

SITE="$(fb hosting:sites:list --json 2>/dev/null | json '((r.result && r.result.sites) || r.result || [])[0].name.split("/").pop()')"
if [ -z "$SITE" ]; then
  azul "Creando el sitio de Hosting…"
  fb hosting:sites:create "$PROJECT" >/dev/null || true
  SITE="$PROJECT"
fi
ok "Sitio de Hosting: $SITE"

# --- 3. Firestore -------------------------------------------------------------
azul "Revisando la base de datos Firestore…"
if command -v gcloud >/dev/null 2>&1; then
  gcloud services enable firestore.googleapis.com --project "$PROJECT" >/dev/null 2>&1 || true
fi
if fb firestore:databases:list --json 2>/dev/null | grep -q '/databases/(default)'; then
  ok "Firestore ya existe"
else
  echo "Creando Firestore en la ubicación \"$LOCATION\"…"
  fb firestore:databases:create "(default)" --location "$LOCATION" >/dev/null
  ok "Firestore creada"
fi

# --- 4. Inicio de sesión anónimo ---------------------------------------------
API_KEY="$(fb apps:sdkconfig WEB "$APP_ID" --json 2>/dev/null | json '(r.result.sdkConfig||r.result.fileContents&&JSON.parse(r.result.fileContents.match(/\{[\s\S]*\}/)[0])).apiKey')"
[ -n "$API_KEY" ] || error "No se pudo leer la configuración de la app web."

anon_works() {
  curl -fsS -o /dev/null -X POST -H 'Content-Type: application/json' \
    -d '{"returnSecureToken":true}' \
    "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=$API_KEY" 2>/dev/null
}

azul "Activando el inicio de sesión anónimo…"
if anon_works; then
  ok "El inicio de sesión anónimo ya estaba activo"
else
  ACTIVADO=no
  if command -v gcloud >/dev/null 2>&1 && TOKEN="$(gcloud auth print-access-token 2>/dev/null)"; then
    gcloud services enable identitytoolkit.googleapis.com --project "$PROJECT" >/dev/null 2>&1 || true
    if curl -fsS -o /dev/null -X PATCH \
      -H "Authorization: Bearer $TOKEN" -H "x-goog-user-project: $PROJECT" -H 'Content-Type: application/json' \
      -d '{"signIn":{"anonymous":{"enabled":true}}}' \
      "https://identitytoolkit.googleapis.com/admin/v2/projects/$PROJECT/config?updateMask=signIn.anonymous.enabled"; then
      sleep 3
      anon_works && ACTIVADO=si
    fi
  fi
  if [ "$ACTIVADO" = si ]; then
    ok "Inicio de sesión anónimo activado"
  else
    aviso "No pude activarlo automáticamente. Hazlo a mano (30 segundos):"
    echo "   https://console.firebase.google.com/project/$PROJECT/authentication/providers"
    echo "   → Comenzar → Anónimo → Habilitar → Guardar"
    read -r -p "   Cuando lo hayas hecho, presiona Enter para continuar… " _
    anon_works || error "El inicio de sesión anónimo sigue desactivado. Actívalo y vuelve a correr este comando."
    ok "Inicio de sesión anónimo activo"
  fi
fi

# --- 5. Compilar y publicar ----------------------------------------------------
azul "Compilando la app…"
npm run build >/dev/null
ok "App compilada"

azul "Publicando la app y las reglas de seguridad…"
fb deploy --only hosting,firestore --non-interactive

# --- 6. Verificar ---------------------------------------------------------------
URL="https://$SITE.web.app"
azul "Verificando…"
sleep 3
if curl -fsS "$URL/__/firebase/init.json" | grep -q '"apiKey"'; then
  ok "El sitio responde y tiene su configuración"
else
  aviso "El sitio aún no responde; a veces tarda un minuto la primera vez."
fi

printf '\n\033[1;32m🎉 ¡Listo! Tu app está publicada en:\033[0m\n\n    \033[1m%s\033[0m\n\n' "$URL"
echo "Ábrela en tu celular y compártela con los demás jugadores."
