import React, { useEffect, useMemo, useState } from 'react';
import { Leaf } from 'lucide-react';

/* ------------------------------------------------------------------ */
/*  Calcul de la série (partagé entre Accueil et Profil)               */
/* ------------------------------------------------------------------ */

export function calculerStreak(histQuotidien) {
  const TOTAL = 11;
  const SEUIL = 0.67;

  const jourValide = (decalage) => {
    const d = new Date();
    d.setDate(d.getDate() - decalage);
    const key = d.toISOString().split('T')[0];
    const valeur = histQuotidien[key] || 0;
    return valeur / TOTAL >= SEUIL;
  };

  // Si aujourd'hui n'est pas encore validé, la journée n'est pas finie :
  // on compte à partir d'hier pour ne pas afficher 0 chaque matin.
  // Un jour entier raté, lui, casse bien la série (pas de jour de grâce).
  let i = jourValide(0) ? 0 : 1;
  let streak = 0;

  while (jourValide(i)) {
    streak++;
    i++;
  }
  return streak;
}

/* ------------------------------------------------------------------ */
/*  Série de connexion (jours où l'app est ouverte, routines ignorées) */
/* ------------------------------------------------------------------ */

const CLE_CONNEXIONS = 'jours_connexion';

function cleJour(decalage = 0) {
  const d = new Date();
  d.setDate(d.getDate() - decalage);
  const mois = String(d.getMonth() + 1).padStart(2, '0');
  const jour = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mois}-${jour}`;
}

function lireConnexions() {
  try {
    const liste = JSON.parse(localStorage.getItem(CLE_CONNEXIONS) || '[]');
    return Array.isArray(liste) ? liste : [];
  } catch {
    return [];
  }
}

export function enregistrerConnexion() {
  const liste = lireConnexions();
  const aujourdhui = cleJour(0);
  if (!liste.includes(aujourdhui)) {
    liste.push(aujourdhui);
    // On garde environ 13 mois d'historique
    localStorage.setItem(CLE_CONNEXIONS, JSON.stringify(liste.slice(-400)));
  }
}

export function calculerSerieConnexion() {
  const ensemble = new Set(lireConnexions());
  let streak = 0;
  // Un jour sans connexion casse la série (pas de jour de grâce)
  while (ensemble.has(cleJour(streak))) {
    streak++;
  }
  return streak;
}

/* ------------------------------------------------------------------ */
/*  Paliers : 7, 14, 30, puis tous les 30 jours (60, 90, 120...)       */
/* ------------------------------------------------------------------ */

const PALIERS_FIXES = [7, 14, 30];

function palierAtteint(streak) {
  if (streak >= 30) return Math.floor(streak / 30) * 30;
  const atteints = PALIERS_FIXES.filter((p) => streak >= p);
  return atteints.length ? atteints[atteints.length - 1] : 0;
}

function prochainPalier(streak) {
  const fixe = PALIERS_FIXES.find((p) => streak < p);
  if (fixe) return fixe;
  return (Math.floor(streak / 30) + 1) * 30;
}

/* ------------------------------------------------------------------ */
/*  Confettis (CSS pur, sans dépendance)                               */
/* ------------------------------------------------------------------ */

const COULEURS = ['#A8CDD8', '#C8B89A', '#5C3D2E', '#82A5BE', '#EAF3DE', '#FAEEDA'];

function Confettis() {
  const morceaux = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => ({
        id: i,
        gauche: Math.random() * 100,
        delai: Math.random() * 0.6,
        duree: 2.2 + Math.random() * 1.4,
        taille: 6 + Math.random() * 6,
        rotation: Math.random() * 360,
        couleur: COULEURS[i % COULEURS.length],
        arrondi: i % 3 === 0,
      })),
    []
  );

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: 1000,
      }}
    >
      <style>{`
        @keyframes serenitine-confetti-chute {
          0%   { transform: translateY(-20px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(105vh) rotate(720deg); opacity: 0; }
        }
      `}</style>
      {morceaux.map((m) => (
        <span
          key={m.id}
          style={{
            position: 'absolute',
            top: 0,
            left: `${m.gauche}%`,
            width: m.taille,
            height: m.taille * 0.6,
            background: m.couleur,
            borderRadius: m.arrondi ? '50%' : 2,
            transform: `rotate(${m.rotation}deg)`,
            animation: `serenitine-confetti-chute ${m.duree}s ${m.delai}s ease-in forwards`,
          }}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Composant principal                                                */
/* ------------------------------------------------------------------ */

const CLE_PALIER_CELEBRE = 'streak_dernier_palier_celebre';

function StreakProgress() {
  // Enregistre la connexion du jour puis calcule la série (une seule fois à l'affichage)
  const [streak] = useState(() => {
    enregistrerConnexion();
    return calculerSerieConnexion();
  });
  const [confettis, setConfettis] = useState(false);

  const atteint = palierAtteint(streak);
  const suivant = prochainPalier(streak);
  const debut = atteint;
  const pct = Math.min(100, Math.max(0, ((streak - debut) / (suivant - debut)) * 100));
  const reste = suivant - streak;

  // Confettis une seule fois par palier
  useEffect(() => {
    if (atteint === 0) {
      // Série cassée ou pas encore de palier : on réarme pour la prochaine fois
      localStorage.removeItem(CLE_PALIER_CELEBRE);
      return;
    }

    const deja = parseInt(localStorage.getItem(CLE_PALIER_CELEBRE) || '0', 10);
    if (atteint > deja) {
      localStorage.setItem(CLE_PALIER_CELEBRE, String(atteint));

      const reduireMouvement =
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (!reduireMouvement) {
        setConfettis(true);
        const t = setTimeout(() => setConfettis(false), 4000);
        return () => clearTimeout(t);
      }
    }
  }, [atteint]);

  let message;
  if (streak <= 1 && atteint === 0) {
    message = 'Reviens chaque jour pour faire grandir ta série.';
  } else if (atteint > 0 && streak === atteint) {
    message = `Bravo, ${atteint} jours de suite ! Prochain palier : ${suivant} jours.`;
  } else {
    message = `Encore ${reste} jour${reste > 1 ? 's' : ''} pour atteindre ${suivant} jours.`;
  }

  return (
    <section
      aria-label="Ma série de connexion"
      style={{
        background: '#FBF8F2',
        border: '1px solid #C8B89A55',
        borderRadius: 16,
        padding: '16px 18px',
        margin: '16px 0',
        color: '#5C3D2E',
      }}
    >
      {confettis && <Confettis />}

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <span
          aria-hidden="true"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 36,
            height: 36,
            borderRadius: '50%',
            background: '#A8CDD833',
            color: '#5C3D2E',
          }}
        >
          <Leaf size={20} strokeWidth={1.6} />
        </span>
        <div>
          <strong style={{ display: 'block', fontSize: 16 }}>
            {streak} jour{streak > 1 ? 's' : ''} de suite
          </strong>
          <span style={{ fontSize: 13, opacity: 0.8 }}>{message}</span>
        </div>
      </div>

      {/* Barre + curseur */}
      <div style={{ position: 'relative', padding: '6px 0' }}>
        <div
          role="progressbar"
          aria-valuemin={debut}
          aria-valuemax={suivant}
          aria-valuenow={streak}
          aria-label={`Progression vers ${suivant} jours`}
          style={{
            height: 10,
            borderRadius: 999,
            background: '#C8B89A44',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${pct}%`,
              height: '100%',
              background: 'linear-gradient(90deg, #A8CDD8, #82A5BE)',
              borderRadius: 999,
              transition: 'width 0.8s ease',
            }}
          />
        </div>

        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '50%',
            left: `${pct}%`,
            width: 20,
            height: 20,
            borderRadius: '50%',
            background: '#FFFFFF',
            border: '3px solid #82A5BE',
            boxShadow: '0 1px 4px rgba(92,61,46,0.25)',
            transform: 'translate(-50%, -50%)',
            transition: 'left 0.8s ease',
          }}
        />
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 12,
          marginTop: 6,
          opacity: 0.75,
        }}
      >
        <span>{debut} j</span>
        <span>{suivant} j</span>
      </div>
    </section>
  );
}

export default StreakProgress;