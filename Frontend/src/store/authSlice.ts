import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { authApi } from '../api';
import { TOKEN_KEY, errorMessage } from '../api/client';
import type { User } from '../types';

interface AuthState {
  token: string | null;
  user: User | null;
  /** 'idle' hasta que se valida el token guardado al abrir la app */
  status: 'idle' | 'loading' | 'ready';
  error: string | null;
  /** true justo después de "Cerrar sesión": las rutas protegidas mandan al inicio y no al login */
  loggedOut: boolean;
}

const initialState: AuthState = {
  token: localStorage.getItem(TOKEN_KEY),
  user: null,
  status: 'idle',
  error: null,
  loggedOut: false,
};

export const login = createAsyncThunk('auth/login', async (p: { email: string; password: string }, { rejectWithValue }) => {
  try {
    return await authApi.login(p.email, p.password);
  } catch (e) {
    return rejectWithValue(errorMessage(e));
  }
});

export const register = createAsyncThunk('auth/register', async (body: Record<string, unknown>, { rejectWithValue }) => {
  try {
    return await authApi.register(body);
  } catch (e) {
    return rejectWithValue(errorMessage(e));
  }
});

/** Al iniciar la app: si hay token guardado, trae el usuario */
export const restoreSession = createAsyncThunk('auth/restore', async (_: void, { rejectWithValue }) => {
  if (!localStorage.getItem(TOKEN_KEY)) return null;
  try {
    return await authApi.me();
  } catch (e) {
    return rejectWithValue(errorMessage(e));
  }
});

const slice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout(state) {
      localStorage.removeItem(TOKEN_KEY);
      state.token = null;
      state.user = null;
      state.status = 'ready';
      state.loggedOut = true;
    },
    /** El token venció o el usuario fue eliminado: se limpia la sesión y las rutas protegidas mandan al login */
    sessionExpired(state) {
      localStorage.removeItem(TOKEN_KEY);
      state.token = null;
      state.user = null;
      state.status = 'ready';
      state.loggedOut = false;
    },
    setUser(state, action: PayloadAction<User>) {
      state.user = action.payload;
    },
    clearError(state) {
      state.error = null;
    },
  },
  extraReducers: (b) => {
    const onAuth = (state: AuthState, action: PayloadAction<{ token: string; user: User }>) => {
      localStorage.setItem(TOKEN_KEY, action.payload.token);
      state.token = action.payload.token;
      state.user = action.payload.user;
      state.status = 'ready';
      state.error = null;
      state.loggedOut = false;
    };
    b.addCase(login.pending, (s) => { s.error = null; })
      .addCase(login.fulfilled, onAuth)
      .addCase(login.rejected, (s, a) => { s.error = a.payload as string; })
      .addCase(register.pending, (s) => { s.error = null; })
      .addCase(register.fulfilled, onAuth)
      .addCase(register.rejected, (s, a) => { s.error = a.payload as string; })
      .addCase(restoreSession.pending, (s) => { s.status = 'loading'; })
      .addCase(restoreSession.fulfilled, (s, a) => {
        s.user = a.payload;
        s.status = 'ready';
      })
      .addCase(restoreSession.rejected, (s) => {
        localStorage.removeItem(TOKEN_KEY);
        s.token = null;
        s.user = null;
        s.status = 'ready';
      });
  },
});

export const { logout, sessionExpired, setUser, clearError } = slice.actions;
export default slice.reducer;
