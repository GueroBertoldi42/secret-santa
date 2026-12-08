// 1) Crea tu proyecto en https://console.firebase.google.com
// 2) Configuración del proyecto > Tus apps > Web (</>) > copia el objeto firebaseConfig
// 3) Pégalo aquí abajo reemplazando los valores.
// Mientras apiKey diga "PEGA_AQUI", el sitio corre en MODO DEMO (todo se guarda solo en tu navegador).
// Estas llaves de Firebase son públicas por diseño; lo que protege los datos son las reglas (firestore.rules).

export const firebaseConfig = {
  apiKey: "PEGA_AQUI",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

export const isConfigured = !firebaseConfig.apiKey.startsWith("PEGA");
