// GÉNÉRÉ par tools/build-inventory.mjs depuis inventaire_commandes_cockpit_v30_complet.json (version du fichier : citadine_pebble_cockpit_v30.blend).
// Ne pas modifier à la main : relancer « npm run inventory ». Les mots-clés de la voix sont dans inventory.fr.js.

export const INVENTORY = [
 {
  "target": "CTRL_CRUISE",
  "label": "Régulateur de vitesse",
  "place": "Branche gauche, colonne côté moyeu, en haut",
  "zone": "Volant",
  "type": "button",
  "kind": "latch",
  "click": "BTN_CRUISE",
  "parts": [
   "BTN_CRUISE"
  ],
  "halos": [
   "HALO_CRUISE"
  ],
  "tellTales": [
   {
    "name": "TT_CRUISE",
    "rgb": [
     0.25,
     1,
     0.45
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_LIMITER",
  "label": "Limiteur de vitesse",
  "place": "Branche gauche, colonne extérieure, en haut",
  "zone": "Volant",
  "type": "button",
  "kind": "latch",
  "click": "BTN_LIMITER",
  "parts": [
   "BTN_LIMITER"
  ],
  "halos": [
   "HALO_LIMITER"
  ],
  "tellTales": [
   {
    "name": "TT_LIMITER",
    "rgb": [
     1,
     0.55,
     0.08
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_SPEED_PLUS",
  "label": "SET+ (vitesse +)",
  "place": "Branche gauche, colonne extérieure, au milieu",
  "zone": "Volant",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_SPEED_PLUS",
  "parts": [
   "BTN_SPEED_PLUS"
  ],
  "halos": [
   "HALO_SPEED_PLUS"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_SPEED_MINUS",
  "label": "SET− (vitesse −)",
  "place": "Branche gauche, colonne extérieure, en bas",
  "zone": "Volant",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_SPEED_MINUS",
  "parts": [
   "BTN_SPEED_MINUS"
  ],
  "halos": [
   "HALO_SPEED_MINUS"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_RES",
  "label": "RES (reprise)",
  "place": "Branche gauche, colonne côté moyeu, au milieu",
  "zone": "Volant",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_RES",
  "parts": [
   "BTN_RES"
  ],
  "halos": [
   "HALO_RES"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_CANCEL",
  "label": "CANCEL (suspension)",
  "place": "Branche gauche, colonne côté moyeu, en bas",
  "zone": "Volant",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_CANCEL",
  "parts": [
   "BTN_CANCEL"
  ],
  "halos": [
   "HALO_CANCEL"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_VOL_PLUS",
  "label": "Volume +",
  "place": "Branche droite, colonne côté moyeu, en haut",
  "zone": "Volant",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_VOL_PLUS",
  "parts": [
   "BTN_VOL_PLUS"
  ],
  "halos": [
   "HALO_VOL_PLUS"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_VOL_MINUS",
  "label": "Volume −",
  "place": "Branche droite, colonne côté moyeu, au milieu",
  "zone": "Volant",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_VOL_MINUS",
  "parts": [
   "BTN_VOL_MINUS"
  ],
  "halos": [
   "HALO_VOL_MINUS"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_TRACK_NEXT",
  "label": "Piste / station suivante",
  "place": "Branche droite, colonne du milieu, en haut",
  "zone": "Volant",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_TRACK_NEXT",
  "parts": [
   "BTN_TRACK_NEXT"
  ],
  "halos": [
   "HALO_TRACK_NEXT"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_TRACK_PREV",
  "label": "Piste / station précédente",
  "place": "Branche droite, colonne du milieu, au milieu",
  "zone": "Volant",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_TRACK_PREV",
  "parts": [
   "BTN_TRACK_PREV"
  ],
  "halos": [
   "HALO_TRACK_PREV"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_PHONE_ANSWER",
  "label": "Décrocher",
  "place": "Branche droite, colonne du milieu, en bas",
  "zone": "Volant",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_PHONE_ANSWER",
  "parts": [
   "BTN_PHONE_ANSWER"
  ],
  "halos": [
   "HALO_PHONE_ANSWER"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_PHONE_HANGUP",
  "label": "Raccrocher / refuser",
  "place": "Branche droite, colonne extérieure, en bas",
  "zone": "Volant",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_PHONE_HANGUP",
  "parts": [
   "BTN_PHONE_HANGUP"
  ],
  "halos": [
   "HALO_PHONE_HANGUP"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_CLUSTER_NAV",
  "label": "Molette du combiné",
  "place": "Branche droite, colonne extérieure, en haut",
  "zone": "Volant",
  "type": "thumbwheel",
  "kind": "momentary",
  "click": "KNOB_CLUSTER_NAV",
  "parts": [
   "KNOB_CLUSTER_NAV"
  ],
  "halos": [
   "HALO_CLUSTER_NAV"
  ],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_HORN",
  "label": "Klaxon (moyeu, airbag)",
  "place": "Centre du volant",
  "zone": "Volant",
  "type": "button",
  "kind": "momentary",
  "click": "STEERING_HUB_COVER",
  "parts": [
   "STEERING_HUB_COVER"
  ],
  "halos": [],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_STALK_LEFT",
  "label": "Manette gauche : clignotants, feux de route, appel de phares",
  "place": "Derrière le volant, à gauche de la colonne (porte la bague d'éclairage et la bague antibrouillards)",
  "zone": "Manettes derrière le volant",
  "type": "stalk",
  "kind": "momentary",
  "click": "STALK_STALK_LEFT",
  "parts": [
   "STALK_RING_INDEX",
   "STALK_RING_INDEX_MARK",
   "STALK_STALK_LEFT",
   "STALK_STALK_LEFT_TIP"
  ],
  "halos": [
   "HALO_STALK_LEFT",
   "HALO_STALK_LEFT_TIP"
  ],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_STALK_RIGHT",
  "label": "Manette droite : essuie-glaces et lave-glaces",
  "place": "Derrière le volant, à droite de la colonne",
  "zone": "Manettes derrière le volant",
  "type": "stalk",
  "kind": "momentary",
  "click": "STALK_STALK_RIGHT",
  "parts": [
   "KNOB_REAR_WIPER",
   "STALK_STALK_RIGHT"
  ],
  "halos": [
   "HALO_REAR_WIPER",
   "HALO_STALK_RIGHT",
   "HALO_WASHER_FRONT",
   "HALO_WIPER_SPEEDS"
  ],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_ESP_OFF",
  "label": "ESP OFF (antipatinage)",
  "place": "Colonne côté porte, en haut",
  "zone": "Planche de bord, à gauche du volant",
  "type": "button",
  "kind": "latch",
  "click": "BTN_ESP_OFF",
  "parts": [
   "BTN_ESP_OFF"
  ],
  "halos": [
   "HALO_ESP_OFF"
  ],
  "tellTales": [
   {
    "name": "TT_ESP_OFF",
    "rgb": [
     1,
     0.08,
     0.05
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_LANE_ASSIST",
  "label": "Aide au maintien de voie",
  "place": "Colonne côté volant, en haut",
  "zone": "Planche de bord, à gauche du volant",
  "type": "button",
  "kind": "latch",
  "click": "BTN_LANE_ASSIST",
  "parts": [
   "BTN_LANE_ASSIST"
  ],
  "halos": [
   "HALO_LANE_ASSIST"
  ],
  "tellTales": [
   {
    "name": "TT_LANE_ASSIST",
    "rgb": [
     1,
     0.08,
     0.05
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_SPEED_ALERT_OFF",
  "label": "Coupure de l'alerte de vitesse (ISA)",
  "place": "Colonne côté porte, au milieu",
  "zone": "Planche de bord, à gauche du volant",
  "type": "button",
  "kind": "latch",
  "click": "BTN_SPEED_ALERT_OFF",
  "parts": [
   "BTN_SPEED_ALERT_OFF"
  ],
  "halos": [
   "HALO_SPEED_ALERT_OFF"
  ],
  "tellTales": [
   {
    "name": "TT_SPEED_ALERT_OFF",
    "rgb": [
     1,
     0.08,
     0.05
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_STEERING_HEAT",
  "label": "Volant chauffant",
  "place": "Colonne côté volant, au milieu",
  "zone": "Planche de bord, à gauche du volant",
  "type": "button",
  "kind": "latch",
  "click": "BTN_STEERING_HEAT",
  "parts": [
   "BTN_STEERING_HEAT"
  ],
  "halos": [
   "HALO_STEERING_HEAT"
  ],
  "tellTales": [
   {
    "name": "TT_STEERING_HEAT",
    "rgb": [
     1,
     0.08,
     0.05
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_CHARGE_FLAP",
  "label": "Trappe de recharge",
  "place": "Colonne côté porte, en bas",
  "zone": "Planche de bord, à gauche du volant",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_CHARGE_FLAP",
  "parts": [
   "BTN_CHARGE_FLAP"
  ],
  "halos": [
   "HALO_CHARGE_FLAP"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_TAILGATE",
  "label": "Ouverture du hayon",
  "place": "Colonne côté volant, en bas",
  "zone": "Planche de bord, à gauche du volant",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_TAILGATE",
  "parts": [
   "BTN_TAILGATE"
  ],
  "halos": [
   "HALO_TAILGATE"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_SCREEN_GPS_LIVE",
  "label": "GPS en temps réel",
  "place": "Écran central, en haut à gauche",
  "zone": "Écran central (interface tactile)",
  "type": "virtuel_ecran",
  "kind": "screen",
  "click": null,
  "parts": [],
  "halos": [],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": [
   0.62,
   0.5567,
   0.8455,
   0.9138
  ]
 },
 {
  "target": "CTRL_SCREEN_TRIP_OVERVIEW",
  "label": "Vue globale du trajet",
  "place": "Écran central, en bas à gauche, sous le GPS",
  "zone": "Écran central (interface tactile)",
  "type": "virtuel_ecran",
  "kind": "screen",
  "click": null,
  "parts": [],
  "halos": [],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": [
   0.62,
   0.335,
   0.8455,
   0.5443
  ]
 },
 {
  "target": "CTRL_SCREEN_DETECTION",
  "label": "Détection de l'environnement",
  "place": "Écran central, à droite, sur toute la hauteur du GPS et du trajet",
  "zone": "Écran central (interface tactile)",
  "type": "virtuel_ecran",
  "kind": "screen",
  "click": null,
  "parts": [],
  "halos": [],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": [
   0.8505,
   0.335,
   1,
   0.9138
  ]
 },
 {
  "target": "CTRL_SCREEN_APP_NAVIGATION",
  "label": "Application Navigation",
  "place": "Écran central, rangée des applications, 1re icône en partant de la gauche",
  "zone": "Écran central (interface tactile)",
  "type": "virtuel_ecran",
  "kind": "screen",
  "click": null,
  "parts": [],
  "halos": [],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": [
   0.6607,
   0.2057,
   0.7316,
   0.3214
  ]
 },
 {
  "target": "CTRL_SCREEN_APP_PHONE",
  "label": "Application Téléphone",
  "place": "Écran central, rangée des applications, 2e icône en partant de la gauche",
  "zone": "Écran central (interface tactile)",
  "type": "virtuel_ecran",
  "kind": "screen",
  "click": null,
  "parts": [],
  "halos": [],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": [
   0.7366,
   0.2057,
   0.8075,
   0.3214
  ]
 },
 {
  "target": "CTRL_SCREEN_APP_MUSIC",
  "label": "Application Musique",
  "place": "Écran central, rangée des applications, 3e icône en partant de la gauche",
  "zone": "Écran central (interface tactile)",
  "type": "virtuel_ecran",
  "kind": "screen",
  "click": null,
  "parts": [],
  "halos": [],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": [
   0.8125,
   0.2057,
   0.8834,
   0.3214
  ]
 },
 {
  "target": "CTRL_SCREEN_APP_VEHICLE",
  "label": "Application Véhicule",
  "place": "Écran central, rangée des applications, 4e icône en partant de la gauche",
  "zone": "Écran central (interface tactile)",
  "type": "virtuel_ecran",
  "kind": "screen",
  "click": null,
  "parts": [],
  "halos": [],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": [
   0.8884,
   0.2057,
   0.9593,
   0.3214
  ]
 },
 {
  "target": "CTRL_SCREEN_TEMP_DRIVER",
  "label": "Température conducteur (écran)",
  "place": "Écran central, barre climatisation, à gauche",
  "zone": "Écran central (interface tactile)",
  "type": "virtuel_ecran",
  "kind": "screen",
  "click": null,
  "parts": [],
  "halos": [],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": [
   0.6767,
   0.0259,
   0.7467,
   0.1921
  ]
 },
 {
  "target": "CTRL_SCREEN_SEAT_HEAT_DRIVER",
  "label": "Siège chauffant conducteur (écran)",
  "place": "Écran central, barre climatisation, à côté de la température conducteur",
  "zone": "Écran central (interface tactile)",
  "type": "virtuel_ecran",
  "kind": "screen",
  "click": null,
  "parts": [],
  "halos": [],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": [
   0.7517,
   0.0259,
   0.7767,
   0.1921
  ]
 },
 {
  "target": "CTRL_SCREEN_CLIMATE",
  "label": "Ventilation, AUTO et A/C (écran)",
  "place": "Écran central, barre climatisation, au centre",
  "zone": "Écran central (interface tactile)",
  "type": "virtuel_ecran",
  "kind": "screen",
  "click": null,
  "parts": [],
  "halos": [],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": [
   0.79,
   0.0259,
   0.83,
   0.1921
  ]
 },
 {
  "target": "CTRL_SCREEN_SEAT_HEAT_PASSENGER",
  "label": "Siège chauffant passager (écran)",
  "place": "Écran central, barre climatisation, à côté de la température passager",
  "zone": "Écran central (interface tactile)",
  "type": "virtuel_ecran",
  "kind": "screen",
  "click": null,
  "parts": [],
  "halos": [],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": [
   0.8433,
   0.0259,
   0.8683,
   0.1921
  ]
 },
 {
  "target": "CTRL_SCREEN_TEMP_PASSENGER",
  "label": "Température passager (écran)",
  "place": "Écran central, barre climatisation, à droite",
  "zone": "Écran central (interface tactile)",
  "type": "virtuel_ecran",
  "kind": "screen",
  "click": null,
  "parts": [],
  "halos": [],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": [
   0.8733,
   0.0259,
   0.9433,
   0.1921
  ]
 },
 {
  "target": "CTRL_GEAR_SELECTOR",
  "label": "Sélecteur de vitesses (by-wire)",
  "place": "Rangée avant de la console, côté passager",
  "zone": "Console centrale, rangées avant et milieu",
  "type": "lever",
  "kind": "momentary",
  "click": "BTN_GEAR_SELECTOR",
  "parts": [
   "BTN_GEAR_SELECTOR"
  ],
  "halos": [
   "HALO_GEAR_SELECTOR"
  ],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_PARK_BUTTON",
  "label": "Bouton P (sur le pommeau du sélecteur)",
  "place": "Dessus du pommeau du sélecteur",
  "zone": "Console centrale, rangées avant et milieu",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_PARK_BUTTON",
  "parts": [
   "BTN_PARK_BUTTON",
   "BTN_PARK_BUTTON_RING"
  ],
  "halos": [
   "HALO_PARK_BUTTON"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_START_STOP",
  "label": "Start & Stop (démarrage / arrêt)",
  "place": "Rangée avant de la console, côté conducteur, à côté du sélecteur",
  "zone": "Console centrale, rangées avant et milieu",
  "type": "button",
  "kind": "latch",
  "click": "BTN_START_STOP",
  "parts": [
   "BTN_START_STOP",
   "BTN_START_STOP_ACCENT"
  ],
  "halos": [
   "HALO_START_STOP"
  ],
  "tellTales": [
   {
    "name": "TT_START_STOP",
    "rgb": [
     0.9,
     0.95,
     1
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_EPB",
  "label": "Frein de parking électrique",
  "place": "Rangée du milieu de la console, côté passager",
  "zone": "Console centrale, rangées avant et milieu",
  "type": "button",
  "kind": "latch",
  "click": "BTN_EPB",
  "parts": [
   "BTN_EPB"
  ],
  "halos": [
   "HALO_EPB"
  ],
  "tellTales": [
   {
    "name": "TT_EPB",
    "rgb": [
     1,
     0.08,
     0.05
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_AUTO_HOLD",
  "label": "Auto Hold",
  "place": "Rangée du milieu de la console, côté conducteur",
  "zone": "Console centrale, rangées avant et milieu",
  "type": "button",
  "kind": "latch",
  "click": "BTN_AUTO_HOLD",
  "parts": [
   "BTN_AUTO_HOLD"
  ],
  "halos": [
   "HALO_AUTO_HOLD"
  ],
  "tellTales": [
   {
    "name": "TT_AUTO_HOLD",
    "rgb": [
     0.25,
     1,
     0.45
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_TEMP_DRIVER",
  "label": "Température côté conducteur",
  "place": "Barre de commandes, côté conducteur",
  "zone": "Console centrale, barre climatisation et média",
  "type": "knob",
  "kind": "momentary",
  "click": "KNOB_TEMP_DRIVER",
  "parts": [
   "KNOB_TEMP_DRIVER",
   "KNOB_TEMP_DRIVER_MARK"
  ],
  "halos": [
   "HALO_TEMP_DRIVER"
  ],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_TEMP_PASSENGER",
  "label": "Température côté passager",
  "place": "Barre de commandes, côté passager",
  "zone": "Console centrale, barre climatisation et média",
  "type": "knob",
  "kind": "momentary",
  "click": "KNOB_TEMP_PASSENGER",
  "parts": [
   "KNOB_TEMP_PASSENGER",
   "KNOB_TEMP_PASSENGER_MARK"
  ],
  "halos": [
   "HALO_TEMP_PASSENGER"
  ],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_FAN",
  "label": "Vitesse de ventilation",
  "place": "Barre de commandes, au centre",
  "zone": "Console centrale, barre climatisation et média",
  "type": "knob",
  "kind": "momentary",
  "click": "KNOB_FAN",
  "parts": [
   "KNOB_FAN",
   "KNOB_FAN_MARK"
  ],
  "halos": [
   "HALO_FAN"
  ],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_CLIMATE_AUTO",
  "label": "Climatisation automatique",
  "place": "Barre de commandes",
  "zone": "Console centrale, barre climatisation et média",
  "type": "button",
  "kind": "latch",
  "click": "BTN_CLIMATE_AUTO",
  "parts": [
   "BTN_CLIMATE_AUTO"
  ],
  "halos": [
   "HALO_CLIMATE_AUTO"
  ],
  "tellTales": [
   {
    "name": "TT_CLIMATE_AUTO",
    "rgb": [
     0.25,
     1,
     0.45
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_AIRFLOW",
  "label": "Répartition de l'air",
  "place": "Barre de commandes",
  "zone": "Console centrale, barre climatisation et média",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_AIRFLOW",
  "parts": [
   "BTN_AIRFLOW"
  ],
  "halos": [
   "HALO_AIRFLOW"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_RECIRC",
  "label": "Recyclage de l'air",
  "place": "Barre de commandes",
  "zone": "Console centrale, barre climatisation et média",
  "type": "button",
  "kind": "latch",
  "click": "BTN_RECIRC",
  "parts": [
   "BTN_RECIRC"
  ],
  "halos": [
   "HALO_RECIRC"
  ],
  "tellTales": [
   {
    "name": "TT_RECIRC",
    "rgb": [
     0.25,
     1,
     0.45
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_DEFROST_FRONT",
  "label": "Désembuage / dégivrage du pare-brise",
  "place": "Barre de commandes",
  "zone": "Console centrale, barre climatisation et média",
  "type": "button",
  "kind": "latch",
  "click": "BTN_DEFROST_FRONT",
  "parts": [
   "BTN_DEFROST_FRONT"
  ],
  "halos": [
   "HALO_DEFROST_FRONT"
  ],
  "tellTales": [
   {
    "name": "TT_DEFROST_FRONT",
    "rgb": [
     1,
     0.55,
     0.08
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_DEFROST_REAR",
  "label": "Dégivrage de la lunette arrière et des rétroviseurs",
  "place": "Barre de commandes",
  "zone": "Console centrale, barre climatisation et média",
  "type": "button",
  "kind": "latch",
  "click": "BTN_DEFROST_REAR",
  "parts": [
   "BTN_DEFROST_REAR"
  ],
  "halos": [
   "HALO_DEFROST_REAR"
  ],
  "tellTales": [
   {
    "name": "TT_DEFROST_REAR",
    "rgb": [
     1,
     0.55,
     0.08
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_SEAT_HEAT_DRIVER",
  "label": "Siège chauffant conducteur",
  "place": "Barre de commandes, côté conducteur",
  "zone": "Console centrale, barre climatisation et média",
  "type": "button",
  "kind": "latch",
  "click": "BTN_SEAT_HEAT_DRIVER",
  "parts": [
   "BTN_SEAT_HEAT_DRIVER"
  ],
  "halos": [
   "HALO_SEAT_HEAT_DRIVER"
  ],
  "tellTales": [
   {
    "name": "TT_SEAT_HEAT_DRIVER",
    "rgb": [
     1,
     0.55,
     0.08
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_SEAT_HEAT_PASSENGER",
  "label": "Siège chauffant passager",
  "place": "Barre de commandes, côté passager",
  "zone": "Console centrale, barre climatisation et média",
  "type": "button",
  "kind": "latch",
  "click": "BTN_SEAT_HEAT_PASSENGER",
  "parts": [
   "BTN_SEAT_HEAT_PASSENGER"
  ],
  "halos": [
   "HALO_SEAT_HEAT_PASSENGER"
  ],
  "tellTales": [
   {
    "name": "TT_SEAT_HEAT_PASSENGER",
    "rgb": [
     1,
     0.55,
     0.08
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_HAZARD",
  "label": "Feux de détresse",
  "place": "Barre de commandes, au centre",
  "zone": "Console centrale, barre climatisation et média",
  "type": "button",
  "kind": "latch",
  "click": "BTN_HAZARD",
  "parts": [
   "BTN_HAZARD"
  ],
  "halos": [
   "HALO_HAZARD"
  ],
  "tellTales": [
   {
    "name": "TT_HAZARD",
    "rgb": [
     1,
     0.08,
     0.05
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": true,
  "zoneUv": null
 },
 {
  "target": "CTRL_MEDIA_POWER",
  "label": "Marche / arrêt multimédia",
  "place": "Barre de commandes",
  "zone": "Console centrale, barre climatisation et média",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_MEDIA_POWER",
  "parts": [
   "BTN_MEDIA_POWER"
  ],
  "halos": [
   "HALO_MEDIA_POWER"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_VOLUME",
  "label": "Volume (molette)",
  "place": "Barre de commandes, côté passager",
  "zone": "Console centrale, barre climatisation et média",
  "type": "knob",
  "kind": "momentary",
  "click": "KNOB_VOLUME",
  "parts": [
   "KNOB_VOLUME",
   "KNOB_VOLUME_MARK"
  ],
  "halos": [
   "HALO_VOLUME"
  ],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_MIRROR_FOLD",
  "label": "Rabattement des rétroviseurs",
  "place": "Module au-dessus de la poignée",
  "zone": "Porte conducteur",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_MIRROR_FOLD",
  "parts": [
   "BTN_MIRROR_FOLD"
  ],
  "halos": [
   "HALO_MIRROR_FOLD"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_MIRROR_SELECT_L",
  "label": "Sélection du rétroviseur gauche",
  "place": "Module au-dessus de la poignée",
  "zone": "Porte conducteur",
  "type": "button",
  "kind": "latch",
  "click": "BTN_MIRROR_SELECT_L",
  "parts": [
   "BTN_MIRROR_SELECT_L"
  ],
  "halos": [
   "HALO_MIRROR_SELECT_L"
  ],
  "tellTales": [
   {
    "name": "TT_MIRROR_SELECT_L",
    "rgb": [
     0.9,
     0.95,
     1
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_MIRROR_SELECT_R",
  "label": "Sélection du rétroviseur droit",
  "place": "Module au-dessus de la poignée",
  "zone": "Porte conducteur",
  "type": "button",
  "kind": "latch",
  "click": "BTN_MIRROR_SELECT_R",
  "parts": [
   "BTN_MIRROR_SELECT_R"
  ],
  "halos": [
   "HALO_MIRROR_SELECT_R"
  ],
  "tellTales": [
   {
    "name": "TT_MIRROR_SELECT_R",
    "rgb": [
     0.9,
     0.95,
     1
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_MIRROR_ADJUST",
  "label": "Réglage du rétroviseur",
  "place": "Module au-dessus de la poignée",
  "zone": "Porte conducteur",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_MIRROR_ADJUST",
  "parts": [
   "BTN_MIRROR_ADJUST"
  ],
  "halos": [
   "HALO_MIRROR_ADJUST"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_DOOR_UNLOCK",
  "label": "Déverrouillage centralisé",
  "place": "Module au-dessus de la poignée",
  "zone": "Porte conducteur",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_DOOR_UNLOCK",
  "parts": [
   "BTN_DOOR_UNLOCK"
  ],
  "halos": [
   "HALO_DOOR_UNLOCK"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_DOOR_LOCK",
  "label": "Verrouillage centralisé",
  "place": "Module au-dessus de la poignée",
  "zone": "Porte conducteur",
  "type": "button",
  "kind": "latch",
  "click": "BTN_DOOR_LOCK",
  "parts": [
   "BTN_DOOR_LOCK"
  ],
  "halos": [
   "HALO_DOOR_LOCK"
  ],
  "tellTales": [
   {
    "name": "TT_DOOR_LOCK",
    "rgb": [
     1,
     0.08,
     0.05
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_WINDOW_FL",
  "label": "Lève-vitre avant gauche",
  "place": "Accoudoir de la porte conducteur",
  "zone": "Porte conducteur",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_WINDOW_FL",
  "parts": [
   "BTN_WINDOW_FL"
  ],
  "halos": [
   "HALO_WINDOW_FL"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_WINDOW_FR",
  "label": "Lève-vitre avant droit (depuis la porte conducteur)",
  "place": "Accoudoir de la porte conducteur",
  "zone": "Porte conducteur",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_WINDOW_FR",
  "parts": [
   "BTN_WINDOW_FR"
  ],
  "halos": [
   "HALO_WINDOW_FR"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_WINDOW_RL",
  "label": "Lève-vitre arrière gauche",
  "place": "Accoudoir de la porte conducteur",
  "zone": "Porte conducteur",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_WINDOW_RL",
  "parts": [
   "BTN_WINDOW_RL"
  ],
  "halos": [
   "HALO_WINDOW_RL"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_WINDOW_RR",
  "label": "Lève-vitre arrière droit",
  "place": "Accoudoir de la porte conducteur",
  "zone": "Porte conducteur",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_WINDOW_RR",
  "parts": [
   "BTN_WINDOW_RR"
  ],
  "halos": [
   "HALO_WINDOW_RR"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_WINDOW_LOCK",
  "label": "Sécurité enfants (vitres et portes arrière)",
  "place": "Accoudoir de la porte conducteur",
  "zone": "Porte conducteur",
  "type": "button",
  "kind": "latch",
  "click": "BTN_WINDOW_LOCK",
  "parts": [
   "BTN_WINDOW_LOCK"
  ],
  "halos": [
   "HALO_WINDOW_LOCK"
  ],
  "tellTales": [
   {
    "name": "TT_WINDOW_LOCK",
    "rgb": [
     1,
     0.55,
     0.08
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_WINDOW_PASSENGER",
  "label": "Lève-vitre passager (sur la porte passager)",
  "place": "Accoudoir de la porte passager",
  "zone": "Porte passager",
  "type": "button",
  "kind": "momentary",
  "click": "BTN_WINDOW_PASSENGER",
  "parts": [
   "BTN_WINDOW_PASSENGER"
  ],
  "halos": [
   "HALO_WINDOW_PASSENGER"
  ],
  "tellTales": [],
  "press": true,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_SOS",
  "label": "Appel d'urgence SOS (eCall)",
  "place": "Console de plafond, au-dessus du rétroviseur",
  "zone": "Plafonnier",
  "type": "button",
  "kind": "latch",
  "click": "BTN_SOS",
  "parts": [
   "BTN_SOS"
  ],
  "halos": [
   "HALO_SOS"
  ],
  "tellTales": [
   {
    "name": "TT_SOS",
    "rgb": [
     1,
     0.08,
     0.05
    ]
   }
  ],
  "press": true,
  "blinkWhenOn": true,
  "zoneUv": null
 },
 {
  "target": "CTRL_HOOD_RELEASE",
  "label": "Tirette d'ouverture du capot",
  "place": "Garniture gauche de l'espace pieds conducteur, dans une niche",
  "zone": "Espace pieds et plancher",
  "type": "lever",
  "kind": "momentary",
  "click": "HOOD_RELEASE",
  "parts": [
   "HOOD_RELEASE"
  ],
  "halos": [
   "HALO_HOOD_RELEASE"
  ],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": null
 },
 {
  "target": "CTRL_FUEL_FLAP",
  "label": "Tirette de trappe à carburant",
  "place": "Plancher entre le siège conducteur et la porte (style Toyota)",
  "zone": "Espace pieds et plancher",
  "type": "lever",
  "kind": "momentary",
  "click": "BTN_FUEL_FLAP",
  "parts": [
   "BTN_FUEL_FLAP"
  ],
  "halos": [
   "HALO_FUEL_FLAP_LEVER",
   "HALO_FUEL_FLAP"
  ],
  "tellTales": [],
  "press": false,
  "blinkWhenOn": false,
  "zoneUv": null
 }
];
