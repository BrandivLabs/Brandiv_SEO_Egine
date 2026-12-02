import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { api, setToken, getToken } from "./api";

interface AuthState {
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string, workspaceName: string) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthState>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setLocalToken] = useState<string | null>(getToken());

  const login = useCallback(async (email: string, password: string) => {
    const res = await api<{ token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(res.token);
    setLocalToken(res.token);
  }, []);

  const register = useCallback(
    async (email: string, password: string, name: string, workspaceName: string) => {
      const res = await api<{ token: string }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ email, password, name, workspaceName }),
      });
      setToken(res.token);
      setLocalToken(res.token);
    },
    []
  );

  const logout = useCallback(() => {
    setToken(null);
    setLocalToken(null);
  }, []);

  return (
    <AuthContext.Provider value={{ token, login, register, logout, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
