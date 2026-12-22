import { initializeApp } from "firebase/app"
import { getAuth, connectAuthEmulator, signOut } from "firebase/auth"
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore"

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY as string

export const app = initializeApp({
  apiKey,
  projectId: "demo-oralcare",
})

export const auth = getAuth(app)

export const db = getFirestore(app)

if (typeof window !== "undefined") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099")
  connectFirestoreEmulator(db, "127.0.0.1", 8080)
}

export { signOut }
