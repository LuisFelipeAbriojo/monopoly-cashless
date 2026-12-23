# 🏦 Banco Monopoly

App web para celular que reemplaza los billetes en una partida de Monopoly.
Una persona crea la partida y es el **banquero**; los demás entran con un **código de 4 letras**
(por ejemplo `MX7K`) y ven todos los saldos en tiempo real. Solo el banquero puede mover dinero, y eso
lo garantizan las reglas de seguridad del servidor, no solo la app.

**Hecha con:** Vite, React, TypeScript, Tailwind, Firebase (Firestore, Auth anónima y Hosting).

---

## ¿Qué hace?

**Banquero**
- Crea la partida y elige el **formato del dinero**:
  - **Clásico:** `$1,500`, Salida `$200`.
  - **Millones:** `2.1M`, `600K`, `770K`, con saldo inicial 15M y Salida 2M por defecto. Los montos se
    escriben con un número y un toque en **K** o **M** (por ejemplo `2.1` + `M`).
- Elige el saldo inicial y cuánto se cobra al pasar por Salida. Puede jugar él también o no.
- Botones grandes: *Pasó por Salida* (+$200), *Alquiler / Transferir*, *Cobrar del banco*, *Pagar al banco*, *Impuesto* y *Monto libre con nota*.
- Si tocas un jugador de la lista se abren las acciones para ese jugador.
- Antes de aplicar un movimiento ves cómo quedan los saldos y un aviso si alguien quedará en negativo.
- *Deshacer último movimiento*: devuelve el dinero y deja el movimiento tachado en el historial.
- *Ceder rol de banquero* a otro jugador (en el menú ⋯).

**Jugadores**
- Su saldo en grande arriba (se pone rojo si es negativo).
- Saldos de todos, con un destello verde o rojo y una burbuja "+$200" cuando cambian.
- Historial en tiempo real, con lo más reciente arriba.

**Otros detalles**
- Nadie necesita cuenta: cada celular recibe una identidad anónima de Firebase.
- Si recargas la página o cierras el navegador, vuelves solo a tu partida.
- El botón del código comparte un enlace `https://tu-app.web.app/?c=MX7K` que ya trae el código escrito.
- Los códigos no usan caracteres que se confunden (sin O, 0, I ni 1).

---

## ⚡ Publicarla en 3 pasos (recomendado, sin instalar nada)

Al final tendrás un enlace como `https://banco-monopoly-1a2b3.web.app` para compartir. Todo funciona en el
**plan gratuito Spark** de Firebase y no pide tarjeta de crédito. Solo necesitas un navegador; puede ser
en la computadora o en el celular, aunque en la computadora es más cómodo.

### 1. Crea el proyecto y activa el acceso anónimo (2 minutos)
1. Entra a **https://console.firebase.google.com** con tu cuenta de Google.
2. Pulsa **"Crear un proyecto"**, ponle un nombre (ej. `banco-monopoly`) y continúa. Google Analytics
   puede ir desactivado. Pulsa **Crear proyecto** y luego **Continuar**.
3. **Anota el ID del proyecto.** Aparece debajo del nombre mientras lo creas, o en ⚙️ → *Configuración del
   proyecto* → *ID del proyecto*. Se ve como `banco-monopoly-1a2b3`.
4. En el menú izquierdo: **Compilación → Authentication → Comenzar → Anónimo → Habilitar → Guardar**.

### 2. Abre Google Cloud Shell
Entra a **https://shell.cloud.google.com** con la **misma cuenta de Google**. Es una terminal gratuita en el
navegador y ya tiene todo instalado. Si te pide aceptar condiciones, acéptalas y espera a que aparezca la
línea para escribir.

### 3. Pega este comando
Cambia `TU-ID-DEL-PROYECTO` por el ID que anotaste y presiona Enter:

```bash
git clone https://github.com/LuisFelipeAbriojo/monopoly-cashless.git && cd monopoly-cashless && bash scripts/publicar.sh TU-ID-DEL-PROYECTO
```

El script hace todo solo: crea la app web, la base de datos Firestore (en `nam5`, EE. UU.), revisa el
acceso anónimo, compila y publica la app con sus reglas de seguridad. Si Firebase te pide iniciar
sesión, te mostrará un enlace: ábrelo, elige tu cuenta, acepta y **pega el código en la misma terminal
de Cloud Shell**. No lo compartas con nadie.

Al terminar verás:
```
🎉 ¡Listo! Tu app está publicada en:
    https://banco-monopoly-1a2b3.web.app
```

> ¿Prefieres la base de datos en otra región? Agrégala al final del comando, por ejemplo
> `bash scripts/publicar.sh TU-ID southamerica-east1`. Solo se elige la primera vez.
>
> ¿Hiciste cambios en el código y quieres volver a publicar? En Cloud Shell:
> `cd ~/monopoly-cashless && git pull && bash scripts/publicar.sh TU-ID`

---

## 📲 Alternativa: publicarla desde tu computadora (paso a paso)

Si prefieres hacerlo en tu computadora en vez de en Cloud Shell, sigue estos pasos.

### Paso 1. Instala Node.js en tu computadora
1. Entra a **https://nodejs.org** y descarga la versión **LTS** (el botón verde).
2. Instálala con las opciones por defecto (Siguiente, Siguiente, Finalizar).
3. Abre una terminal:
   - **Windows:** menú Inicio → escribe `PowerShell` → ábrelo.
   - **Mac:** `Cmd + Espacio` → escribe `Terminal` → Enter.
4. Escribe esto y presiona Enter. Debe salir un número como `v22.x.x`:
   ```bash
   node -v
   ```

### Paso 2. Crea el proyecto en Firebase
1. Entra a **https://console.firebase.google.com** con tu cuenta de Google.
2. Pulsa **"Crear un proyecto"** (o *"Agregar proyecto"*).
3. Ponle un nombre, por ejemplo `banco-monopoly`. Firebase le agrega un identificador único
   (ej. `banco-monopoly-1a2b3`). **Anótalo**: es tu *ID del proyecto*.
4. Cuando pregunte por **Google Analytics**, puedes desactivarlo: no hace falta.
5. Pulsa **Crear proyecto**, espera y pulsa **Continuar**.

> Todo proyecto nuevo empieza en el plan **Spark (gratis)**. Verás "Spark" abajo a la izquierda.
> No lo cambies.

### Paso 3. Registra una "app web"
1. En la página principal del proyecto, pulsa el ícono **`</>`** (Web).
2. Ponle un apodo, por ejemplo `banco-web`.
3. ✅ Marca la casilla **"Configurar también Firebase Hosting para esta app"** y elige tu sitio en la lista.
4. Pulsa **Registrar app**. Las pantallas siguientes muestran código: puedes pulsar **Siguiente** hasta el
   final y **Ir a la consola**. No tienes que copiar nada, porque la app lee su configuración sola cuando
   se publica en Firebase Hosting.

### Paso 4. Activa el inicio de sesión anónimo
1. En el menú izquierdo: **Compilación (Build) → Authentication**.
2. Pulsa **Comenzar**.
3. En la pestaña **Método de acceso (Sign-in method)**, elige **Anónimo**.
4. Activa el interruptor **Habilitar** y pulsa **Guardar**.

### Paso 5. Crea la base de datos Firestore
1. En el menú izquierdo: **Compilación (Build) → Firestore Database**.
2. Pulsa **Crear base de datos**.
3. Si pregunta por la edición, deja **Standard**.
4. **Ubicación:** elige una cercana a ti (por ejemplo `nam5 (United States)` o `southamerica-east1`).
   *No se puede cambiar después.*
5. Elige **Comenzar en modo de producción** y pulsa **Crear**.
   No te preocupes por las reglas: en el paso 7 se suben las reglas seguras de este proyecto.

### Paso 6. Prepara el proyecto en tu computadora
1. Descarga el proyecto: en GitHub pulsa **Code → Download ZIP** y descomprímelo (por ejemplo, en el Escritorio). O, si usas git: `git clone https://github.com/LuisFelipeAbriojo/monopoly-cashless.git`
2. En la terminal, entra a la carpeta. Arrastra la carpeta a la ventana de la terminal después de
   escribir `cd ` (con un espacio al final) y presiona Enter. O escribe la ruta:
   ```bash
   cd Desktop/monopoly-cashless
   ```
   Si descargaste el ZIP, la carpeta se llama `monopoly-cashless-main`: usa ese nombre.
3. Instala las dependencias. Tarda unos minutos y solo se hace una vez:
   ```bash
   npm install
   ```
4. Inicia sesión en Firebase. Se abre el navegador; entra con la misma cuenta de Google y acepta:
   ```bash
   npx firebase login
   ```
5. Conecta la carpeta con tu proyecto:
   ```bash
   npx firebase use --add
   ```
   Elige tu proyecto con las flechas y Enter. Cuando pida un alias escribe `default` y Enter.

### Paso 7. ¡Publica!
```bash
npm run deploy
```
Este comando prepara la app, sube las **reglas de seguridad** de Firestore y publica el sitio. Al final
verás algo como:

```
✔  Deploy complete!
Hosting URL: https://banco-monopoly-1a2b3.web.app
```

🎉 **Ese es tu enlace.** Ábrelo en el celular y compártelo con los demás jugadores.

> 💡 En el celular puedes usar **"Agregar a pantalla de inicio"** (Safari: botón Compartir; Chrome:
> menú ⋮) para que se abra como una app.

### ¿Hiciste cambios? Vuelve a publicar
Cada vez que cambies algo, repite solo esto:
```bash
npm run deploy
```

---

## 🎲 Cómo se juega

1. El banquero abre el enlace, pulsa **Crear partida**, elige el saldo inicial y si también juega.
2. Aparece el **código** arriba, por ejemplo `MX7K`. Al tocarlo puedes mandar la invitación por WhatsApp.
3. Cada jugador abre el enlace, pulsa **Unirme**, escribe el código, su nombre, su ficha y su color.
4. El banquero mueve el dinero y todos lo ven al instante.

---

## 🔐 Seguridad: ¿por qué un jugador no puede hacer trampa?

La app tiene botones solo para el banquero, pero eso no basta: alguien podría escribir código a mano
desde la consola del navegador. Por eso el archivo [`firestore.rules`](firestore.rules) lo hace cumplir
**en el servidor de Google**:

| Acción | ¿Quién puede? |
|---|---|
| Ver partida, saldos e historial | Cualquiera con sesión (anónima) que sepa el código |
| Crear una partida | Cualquiera; queda como banquero de esa partida |
| Unirse (crear su registro de jugador) | Solo **su propio** registro y **con el saldo inicial exacto** |
| Cambiar nombre, ficha o color | Solo el propio jugador; nunca el saldo |
| Cambiar **saldos** | **Solo el banquero actual** |
| Registrar o deshacer movimientos | **Solo el banquero actual**; los montos deben ser enteros positivos |
| Ceder el rol de banquero | Solo el banquero actual, y solo a alguien que ya sea jugador |
| Borrar jugadores o movimientos | Nadie |

Los cambios de saldo se hacen con **escrituras atómicas** (batch o transacción): el saldo del que paga,
el del que cobra y la línea del historial se guardan juntos o no se guarda nada.

### Modelo de datos
```
games/{code}                      bankerUid, startingBalance, status, createdAt,
                                  currency ('classic' | 'km'), goAmount
games/{code}/players/{uid}        name, token, color, balance, joinedAt
games/{code}/transactions/{id}    type, from, to, amount, note, createdAt, createdBy,
                                  undone (+ undoneAt, undoneBy)
```
`from` y `to` son el uid de un jugador o `"BANK"`. En modo `km`, todos los montos se guardan en **miles**
(600 = 600K, 2100 = 2.1M), así siguen siendo números enteros.

---

## 🧪 Para desarrolladores (opcional)

Para probar las reglas y la app en tu computadora con el **emulador de Firebase**, necesitas además
**Java 25 o más nuevo** (por ejemplo [Temurin](https://adoptium.net)).

```bash
npm run test:rules
```
Corre las pruebas de [`tests/rules.test.ts`](tests/rules.test.ts) contra el emulador de Firestore. Entre
otras cosas comprueban que un jugador **no puede**:
- cambiar su saldo, ni con `increment()` ni escondiéndolo junto a un cambio de nombre,
- sobrescribir su documento, ni borrarlo para volver a entrar con saldo nuevo,
- cambiar el saldo o el nombre de otro jugador,
- unirse con un saldo distinto al inicial,
- crear, deshacer o borrar movimientos,
- hacerse banquero o cambiar el saldo inicial,
- y que el banquero anterior pierde los permisos al ceder el rol.

```bash
npm run dev:emu
```
Levanta la app conectada a emuladores locales, sin tocar tu proyecto real. Abre la URL que imprime Vite
en varias pestañas o celulares de tu misma red Wi‑Fi. La interfaz del emulador queda en
http://localhost:4000.

| Script | Qué hace |
|---|---|
| `npm run dev:emu` | App + emuladores locales (Auth y Firestore) |
| `npm run test:rules` | Pruebas de reglas de seguridad |
| `npm run build` | Compila la app a `dist/` |
| `npm run deploy` | Compila y publica Hosting y reglas de Firestore |
| `bash scripts/publicar.sh ID` | Configura el proyecto de Firebase desde cero y publica |

### Estructura
```
firestore.rules            Reglas de seguridad (lo más importante)
tests/rules.test.ts        Pruebas de las reglas con el emulador
src/lib/firebase.ts        Conexión a Firebase (config automática en Hosting)
src/lib/api.ts             Crear/unirse, movimientos atómicos, deshacer, ceder banquero
src/lib/useGame.ts         Suscripción en tiempo real
src/screens/               Inicio y pantalla de partida
src/components/            Hoja de acciones, saldos animados, historial…
```

### Límites del plan gratuito
El plan Spark incluye 50,000 lecturas y 20,000 escrituras de Firestore **por día**. Una partida típica
usa unos pocos cientos, así que alcanza de sobra para jugar en familia o con amigos.
