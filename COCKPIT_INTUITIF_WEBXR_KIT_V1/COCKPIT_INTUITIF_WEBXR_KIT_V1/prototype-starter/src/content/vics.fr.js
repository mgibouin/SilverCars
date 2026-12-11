// Agent vocal VIK (studio de l'équipe, louis-copilote-michel.vik.json) ↔ cockpit — RÉGLAGES MODIFIABLES.
// L'agent n'est PAS modifié : c'est le prototype qui s'adapte à ses messages (voir INTEGRATION_VIK.md).
//
// Messages VIK utilisés (WebSocket ws://localhost:8790/events, ou OSC relayé par tools/serve.mjs) :
//   - { type: 'signal', name: 'commande', value: 'phares' }            signal d'un pattern
//   - { type: 'decision', entry: { table: 'commandes', key: 'Phares' } } ligne de connaissance citée
//   - OSC « /commande phares »                                          action « Envoyer OSC » d'un pattern
// Avec Gemini, ces signaux sont produits par le prototype lui-même, qui exécute le script (src/vik/vikScript.js).
//
// `action` : ce que fait le cockpit — toujours MONTRER la commande, jamais l'activer (dossier §07).
// `status` : 'pret' = exécuté ; 'a-ajouter' = commande présente dans le modèle 3D mais pas encore localisable
//            (journalisé, sans effet) ; 'hors-perimetre' = pas de commande correspondante.

export const VICS = {
  // Le hub de VIK. La page ne s'y connecte pas directement : elle passe par le relais du serveur (/vik/events),
  // qui vise cette adresse (variable VIK_URL de « npm run serve »). Indiqué ici pour mémoire.
  url: 'ws://localhost:8790/events',
  // Envoyer le script d'interaction à Gemini (contexte) au début de chaque conversation (réglable au panneau).
  injectScriptForGemini: true,

  // États de VIK (CONTRACT.md) tels qu'affichés dans le cockpit, avec la couleur du voyant.
  states: {
    idle: { label: 'en attente · appuyez sur le micro', color: '#5A6785' },
    connecting: { label: 'connexion…', color: '#8FA3D9' },
    listening: { label: 'à l’écoute', color: '#4C7DFF' },
    hearing: { label: 'vous entend', color: '#35B9A6' },
    thinking: { label: 'réfléchit…', color: '#EEAF44' },
    speaking: { label: 'parle', color: '#F2F5FF' },
    ended: { label: 'conversation terminée · appuyez sur le micro', color: '#5A6785' },
    error: { label: 'erreur', color: '#DF6359' },
  },
  offline: 'Studio VIK non connecté. Ouvrez le studio VIK sur le PC qui fait tourner le serveur.',
  noStudio: 'Studio VIK fermé : ouvrez la fenêtre du studio.',
  // Réponses du studio à l'appui sur le bouton micro du volant (erreurs du protocole clients de VIK).
  errors: {
    'start-refused': 'Démarrage refusé par VIK : cochez « Clients may start a conversation » ou cliquez sur Start.',
    'no-app': 'Studio VIK fermé : ouvrez la fenêtre du studio.',
  },

  signals: {
    'phares':           { action: 'locate', target: 'HEADLIGHT_BUTTON', status: 'pret' },
    'chauffage-plus':   { action: 'locate', target: 'CLIMATE_CONTROL', status: 'pret' },
    'chauffage-moins':  { action: 'locate', target: 'CLIMATE_CONTROL', status: 'pret' },
    'desembuage':       { action: 'locate', target: 'CTRL_DEFROST_FRONT', status: 'pret' },   // cockpit v30 (inventaire)
    'essuie-glaces':    { action: 'locate', target: 'CTRL_STALK_RIGHT', status: 'pret' },
    'feux-de-detresse': { action: 'locate', target: 'CTRL_HAZARD', status: 'pret' },
    'grande-ecriture':  { action: 'profile.readability', status: 'a-ajouter' },   // F04
    'gps-maison':       { action: 'route.preference', status: 'a-ajouter' },      // G02, lot 3
    'gps-ecoute':       { action: 'route.preference', status: 'a-ajouter' },
    'telephone':        { action: 'locate', target: 'CTRL_SCREEN_APP_PHONE', status: 'pret' },
  },

  // Clé = premier nom de la colonne « name » de la table `commandes` de l'agent.
  commandes: {
    'Phares':           { action: 'locate', target: 'HEADLIGHT_BUTTON', status: 'pret', note: 'l’agent décrit une bague sur le levier gauche : c’est l’emplacement du cockpit Stellantis (KNOB_LIGHT_RING)' },
    'Chauffage':        { action: 'locate', target: 'CLIMATE_CONTROL', status: 'pret' },
    'Désembuage':       { action: 'locate', target: 'CTRL_DEFROST_FRONT', status: 'pret' },   // cockpit v30 (inventaire)
    'Feux de détresse': { action: 'locate', target: 'CTRL_HAZARD', status: 'pret' },
    'Essuie-glaces':    { action: 'locate', target: 'CTRL_STALK_RIGHT', status: 'pret' },
    'Clignotant':       { action: 'locate', target: 'CTRL_STALK_LEFT', status: 'pret' },
    'Radio':            { action: 'locate', target: 'CTRL_MEDIA_POWER', status: 'pret' },
    'Frein à main':     { action: 'locate', target: 'CTRL_EPB', status: 'pret' },
    'Marche arrière':   { action: 'locate', target: 'CTRL_GEAR_SELECTOR', status: 'pret' },
    'Rétroviseurs':     { action: 'locate', target: 'CTRL_MIRROR_ADJUST', status: 'pret' },
  },
  // Absent de l'agent : AUCUNE ligne ni signal pour les antibrouillards (scénario S1). Avec Gemini, le prototype
  // reconnaît lui-même toute commande du cockpit nommée par la personne (dictionnaire, inventaire v30 compris).
};
