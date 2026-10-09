import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import auth, { sessionExpired } from './authSlice';
import { setUnauthorizedHandler } from '../api/client';

export const store = configureStore({ reducer: { auth } });

// Si el backend responde 401 (token vencido o usuario eliminado) se cierra la sesión
setUnauthorizedHandler(() => store.dispatch(sessionExpired()));

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const useCurrentUser = () => useAppSelector((s) => s.auth.user);
