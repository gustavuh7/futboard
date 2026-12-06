import React, { createContext, useContext } from "react";

const AuthContext = createContext({
  usuario: null,
  podeEditar: true,
});

export function AuthProvider({ usuario = null, podeEditar = true, children }) {
  return (
    <AuthContext.Provider value={{ usuario, podeEditar }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
