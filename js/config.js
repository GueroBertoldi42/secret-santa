// 1) Crea tu proyecto en https://console.firebase.google.com
// 2) Configuración del proyecto > Tus apps > Web (</>) > copia el objeto firebaseConfig
// 3) Pégalo aquí abajo reemplazando los valores.
// Mientras apiKey diga "PEGA_AQUI", el sitio corre en MODO DEMO (todo se guarda solo en tu navegador).
// Estas llaves de Firebase son públicas por diseño; lo que protege los datos son las reglas (firestore.rules).

export const firebaseConfig = {
  apiKey: "AIzaSyC1sWmlbNbpIyXRdcu1HNeCEF2M7XK6Bus",
  authDomain: "secret-santa-d1b17.firebaseapp.com",
  projectId: "secret-santa-d1b17",
  storageBucket: "secret-santa-d1b17.firebasestorage.app",
  messagingSenderId: "288277408330",
  appId: "1:288277408330:web:b9b5501a4ba8ff117a14b3"
};

export const isConfigured = !firebaseConfig.apiKey.startsWith("PEGA");
