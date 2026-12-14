import { createContext, useContext } from 'react';

export type ToastTone = 'soleil' | 'lagon';
export type ShowToast = (message: string, tone?: ToastTone) => void;

export const ToastContext = createContext<ShowToast>(() => {});

/** Affiche un petit message éphémère au-dessus de la barre de navigation. */
export const useToast = () => useContext(ToastContext);
