// Tracés des icônes de la charte (grille 24).
export const ICONS = {
  ludotheque: 'M3 20h18M6 20V7h3v13M10 20V4h3v16M15.5 19.5l2.2-11 2.9.6-2.2 11',
  recherche: 'M10.5 4a6.5 6.5 0 1 1 0 13a6.5 6.5 0 1 1 0-13zM20 20l-4.8-4.8',
  favori: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z',
  souhaits: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9-4.3-4.1 5.9-.8z',
  stats: 'M5 20V12M12 20V5M19 20v-8M3 20h18',
  joueurs:
    'M9 5a3 3 0 1 1 0 6a3 3 0 1 1 0-6zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16.5 6.5a2.5 2.5 0 1 1 0 5M17 14c2.5.3 4 2.6 4 5',
  duree: 'M12 4a8 8 0 1 1 0 16a8 8 0 1 1 0-16zM12 8v4.5l3 2',
  partie:
    'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01',
  type: 'M4 4h7l9 9-7 7-9-9zM8 8h.01',
  filtres: 'M4 6h16M7 12h10M10 18h4',
  ajouter: 'M12 5v14M5 12h14',
  valider: 'M5 12.5l4.5 4.5L19 7',
  retour: 'M15 5l-7 7 7 7',
  calendrier: 'M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM4 10h16M8 4v4M16 4v4',
  fermer: 'M6 6l12 12M18 6L6 18',
  modifier: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  reglages:
    'M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6zM12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8',
} as const;

export type IconName = keyof typeof ICONS;
