import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react"
import {
  onAuthStateChanged,
  signOut as signOutFirebase,
  type User,
} from "firebase/auth"
import { doc, getDoc } from "firebase/firestore"
import { db, auth } from "./firebase"

export interface AuthUser {
  uid: string
  email: string
  role: string
  status: string
  fullName?: string
}

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  notice: string | null
  clearNotice: () => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  notice: null,
  clearNotice: () => {},
  signOut: async () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (authUser: User | null) => {
      if (!authUser) {
        setUser(null)
        setLoading(false)
        return
      }
      const uid = authUser.uid
      const userRef = doc(db, "users", uid)
      getDoc(userRef).then((snap) => {
        if (snap.exists()) {
          const data = snap.data()
          const status = data?.status ?? "pending"
          if (status !== "active") {
            const reason = status === "disabled" ? "disabled" : "pending"
            setNotice(`Your account is ${reason}. Please contact an administrator.`)
            signOutFirebase(auth)
            setUser(null)
            setLoading(false)
            return
          }
          setUser({
            uid: uid,
            email: authUser.email ?? "",
            role: data?.role ?? "patient",
            status: data?.status ?? "pending",
            fullName: data?.fullName,
          })
        } else {
          setUser(null)
        }
        setLoading(false)
      }).catch(() => {
        setUser(null)
        setLoading(false)
      })
    })

    return () => unsubscribe()
  }, [])

  const clearNotice = () => setNotice(null)

  const signOut = async () => {
    await signOutFirebase(auth)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, notice, clearNotice, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext)
}
