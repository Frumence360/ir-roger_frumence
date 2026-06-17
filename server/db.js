const { join } = require('path');
const { Low } = require('lowdb');
const { JSONFile } = require('lowdb/node');

const dbPath = join(__dirname, 'data', 'db.json');
const adapter = new JSONFile(dbPath);
const db = new Low(adapter);

const defaultData = {
  content: {
    hero: {
      title: "Bonjour, je suis",
      name: "Ir Frumence",
      subtitle: "Administrateur Réseaux & Développeur Full Stack.",
      cta: "Me contacter"
    },
    about: {
      paragraphs: [
        "Je conçois et développe des sites web modernes, rapides et accessibles. J'aime transformer des idées en expériences numériques claires et efficaces.",
        "Mon objectif est de livrer un code maintenable et des interfaces soignées qui apportent une vraie valeur aux utilisateurs."
      ],
      stats: [
        { number: "20+", label: "Projets réalisés" },
        { number: "3+", label: "Années d'expérience" },
        { number: "15+", label: "Clients satisfaits" }
      ]
    },
    projects: [
      { title: "Création des sites webs", description: "Création de sites web modernes, rapides et adaptés aux besoins des entreprises.", image: "images/ecom.png", demo: "https://kamayi-sarl.vercel.app/", repo: "#" },
      { title: "Dashboard Analytique", description: "Interface de visualisation de données avec graphiques interactifs.", image: "images/img2.JPG", demo: "#", repo: "#" },
      { title: "Administration Réseaux", description: "Installation, sécurisation, audit et maintenance des infrastructures Réseaux.", image: "images/infra.PNG", demo: "#", repo: "#" }
    ],
    skills: [
      { name: "HTML5", icon: "fab fa-html5", level: 95 },
      { name: "CSS3", icon: "fab fa-css3-alt", level: 90 },
      { name: "JavaScript", icon: "fab fa-js", level: 85 },
      { name: "React", icon: "fab fa-react", level: 80 },
      { name: "Node.js", icon: "fab fa-node", level: 75 },
      { name: "Python", icon: "fab fa-python", level: 70 }
    ],
    contact: {
      email: "rogerfrumence@gmail.com",
      phone: "+243 847649171",
      location: "Kolwezi - RDC",
      whatsapp: "https://wa.me/243847649171",
      linkedin: "https://www.linkedin.com/in/roger-frumence-37ba39387",
      twitter: "#"
    },
    formspreeId: "xzdjwdkw"
  },
  visitors: [],
  admin: {},
  sessions: []
};

async function init() {
  await db.read();
  if (!db.data || Object.keys(db.data).length === 0) {
    db.data = defaultData;
    await db.write();
  }
  return db;
}

module.exports = { db, init, defaultData };
