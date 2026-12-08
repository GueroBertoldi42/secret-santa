# 🎁 Secret Santa familiar

Micrositio de intercambio navideño: sorteo en círculo, link privado por persona, PIN, wishlist y revelación animada.
Corre gratis en **GitHub Pages + Firebase (plan Spark, sin tarjeta)**.

## Cómo funciona

1. **`admin.html`** (solo tú): pones reglas, presupuesto, fecha, categorías y participantes, y haces el sorteo.
2. El sorteo arma **un solo círculo**: cada quien le regala al siguiente y el último al primero. Si marcas parejas, nunca se tocan entre sí.
3. Cada persona recibe **su propio link** (botón de WhatsApp o copiar).
4. Al abrirlo: crea su **PIN** → llena su **wishlist** → abre el regalo y ve **a quién le regala** → ve el wishlist de esa persona (se actualiza solo).

## Paso 1: Subir a GitHub Pages (5 min)

1. En GitHub crea un repo nuevo, por ejemplo `secret-santa` (puede ser público).
2. Sube todos estos archivos tal cual (botón *Add file → Upload files*), respetando las carpetas `css/` y `js/`.
3. En el repo ve a **Settings → Pages**, en *Source* elige **Deploy from a branch**, rama `main`, carpeta `/ (root)` y guarda.
4. En 1 o 2 minutos tu sitio queda en `https://TU-USUARIO.github.io/secret-santa/`.

Antes de configurar Firebase el sitio corre en **modo demo** (barra amarilla arriba): todo se guarda solo en tu navegador. Sirve para probarlo tú, pero no para tu familia.

## Paso 2: Crear Firebase (10 min)

1. Entra a <https://console.firebase.google.com> con tu cuenta de Google → **Crear un proyecto**. Nombre: `secret-santa-familia`. Google Analytics: desactívalo, no hace falta.
2. **Base de datos:** menú *Compilación → Firestore Database → Crear base de datos*.
   - Ubicación: `nam5 (United States)` está bien.
   - Modo: **producción**.
   - Ya creada, abre la pestaña **Reglas**, borra lo que haya, pega el contenido de `firestore.rules` y da **Publicar**.
3. **Inicio de sesión del organizador:** *Compilación → Authentication → Comenzar → Google →* habilitar, elige tu correo de soporte y guarda.
   - En *Authentication → Configuración → Dominios autorizados* agrega `TU-USUARIO.github.io`.
4. **Conectar el sitio:** engrane ⚙️ → *Configuración del proyecto* → en *Tus apps* da clic en el ícono web `</>` → ponle un nombre (no actives Hosting) → copia el objeto `firebaseConfig`.
5. Abre `js/config.js` en GitHub (ícono de lápiz), reemplaza los valores con los tuyos y guarda (*Commit changes*).

Las llaves de `firebaseConfig` son públicas por diseño: lo que protege los datos son las reglas del paso 2.

## Paso 3: Usarlo

1. Abre `https://TU-USUARIO.github.io/secret-santa/admin.html` y entra con Google.
2. Crea el intercambio, llena reglas, presupuesto, fecha y los participantes (incluido tú), marca parejas si quieres y da **Guardar cambios**.
3. **Hacer el sorteo** → manda a cada quien su link con el botón de WhatsApp.
4. En el panel ves quién ya abrió su link y quién ya llenó su wishlist, nunca quién le toca a quién.

## Privacidad: qué sí y qué no

- La asignación de cada persona se guarda **cifrada**. La llave solo viaja dentro del link (después del `#`), así que ni el panel ni la consola de Firebase muestran quién le regala a quién.
- Los links son aleatorios e imposibles de adivinar, y las reglas impiden listar jugadores o wishlists.
- **Tú tienes los links**, así que técnicamente podrías abrir uno. Para eso está el PIN: la primera persona que abre un link crea el PIN. Si alguien más lo abre antes, la persona real lo nota de inmediato. Si reinicias el PIN de alguien, esa persona ve el aviso.
- Es un sistema para familia, no un banco: alguien con conocimientos técnicos y el id del wishlist que le toca podría editarlo. Para un intercambio familiar es más que suficiente.

## Rehacer el sorteo

Si cambian los participantes, da **Rehacer sorteo**. Se generan links nuevos, los anteriores dejan de funcionar y se borran los wishlists ya llenados. Mejor hacerlo antes de mandar los links.

## Cambiar el fondo

En `css/styles.css`, dentro de `body`, hay un comentario. Si quieres una imagen de internet, guárdala como `img/fondo.jpg` en el repo y cambia la línea `background-image` por la indicada. Usa imágenes con licencia libre (por ejemplo de Unsplash o Pexels).

## Archivos

| Archivo | Para qué |
|---|---|
| `index.html` | Página personal de cada participante |
| `admin.html` | Panel del organizador |
| `css/styles.css` | Diseño navideño |
| `js/config.js` | Aquí pegas tu configuración de Firebase |
| `js/data.js` | Conexión a Firebase (o modo demo) |
| `js/draw.js` | Sorteo en círculo |
| `js/crypto.js` | Cifrado del sobre y PIN |
| `js/admin.js`, `js/player.js`, `js/ui.js` | Lógica de cada página |
| `firestore.rules` | Reglas de seguridad para pegar en Firebase |

## Probarlo en tu computadora (opcional)

Los módulos de JavaScript no corren abriendo el archivo con doble clic. Desde la carpeta del proyecto:

```bash
python3 -m http.server 8000
```

y abre <http://localhost:8000/admin.html>.
