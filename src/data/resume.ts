// Single source of truth for everything on the site (and in Drive Mode).
// Keep this in sync with the PDF résumé in /public.

export const profile = {
  name: "Sherif Aboraya",
  fullName: "Sherif Hesham Aboraya",
  title: "Frontend Developer",
  specialty: "Vue.js & Nuxt",
  location: "Cairo, Egypt",
  email: "sherifaboraya24@gmail.com",
  phone: "+20 1092129390",
  phoneHref: "tel:+201092129390",
  linkedin: "https://www.linkedin.com/in/sherif-aboraya",
  github: "https://github.com/ShikoFCAI",
  githubUsername: "ShikoFCAI",
  website: "https://sherif-aboraya-portfolio.vercel.app/",
  resumeUrl: "/Sherif_Aboraya_Resume.pdf",
  summary:
    "Frontend Developer with 4+ years of experience building production web applications with Vue 3, Nuxt and TypeScript, from government platforms used by 1,000+ staff to regional media and streaming sites. Focused on reusable component architecture, performance and clean, maintainable code, working closely with designers, backend engineers and product teams in Agile workflows.",
};

export interface Experience {
  company: string;
  role: string;
  period: string;
  start: string;
  location: string;
  description: string[];
  technologies: string[];
  link: string;
  color: string;
}

export const experiences: Experience[] = [
  {
    company: "NexGen Solutions",
    role: "Frontend Developer",
    period: "July 2024 – Present",
    start: "2024",
    location: "Remote · Kuwait",
    description: [
      "Develop enterprise-grade government web applications for the Kuwait Ministry of Finance, serving 1,000+ internal users across multiple departments",
      "Helped migrate the applications from Nuxt 3 to Nuxt 4, moving the stack to the latest major release",
      "Trasul Plus: built a Gmail-like internal messaging platform for 1,000+ Ministry employees, with inbox management, threaded conversations, advanced filters, file attachments, user delegations and entrustment workflows",
      "E-Tendering: developed a government tendering platform covering tender creation, bid submission, evaluation committees and procurement workflows",
      "Built reusable UI components and design-system patterns, improving maintainability, consistency and speed",
      "Optimized performance and architecture, improving page load times and cutting technical debt in a large codebase",
      "Collaborate with backend, design, product and QA teams in Agile workflows using Git and Azure DevOps",
    ],
    technologies: ["Nuxt 4", "Vue 3", "TypeScript", "JavaScript", "Tailwind CSS"],
    link: "https://www.nexgen-kw.com/",
    color: "#10b981",
  },
  {
    company: "Luftborn",
    role: "Frontend Developer",
    period: "March 2024 – July 2024",
    start: "2024",
    location: "Hybrid · Egypt / Denmark",
    description: [
      "Developed core modules of an internal HR management system, including PTO tracking, time logging, employee lifecycle management, role-based access, approval workflows and an employee directory",
      "Built responsive, reusable UI components with Tailwind and enterprise UI patterns for a consistent, usable platform",
      "Worked with frontend and full-stack teams in Agile sprints to deliver production-ready HR workflows",
    ],
    technologies: ["Angular", "TypeScript", "Tailwind CSS"],
    link: "https://www.luftborn.com/",
    color: "#ec4899",
  },
  {
    company: "Augustus Media",
    role: "Frontend Developer",
    period: "October 2022 – March 2024",
    start: "2022",
    location: "On-site · Egypt / Dubai",
    description: [
      "Led a full rebuild of the Smashi TV website, a MENA streaming and media platform for business, tech, sports and culture content, using Vue 3, Nuxt 3, TypeScript and Tailwind, delivering a fast, mobile-first experience",
      "Launched a discount campaign with product and marketing stakeholders that increased sales by 240%",
      "Developed Heart of RAK, a government-backed content platform for the Ras Al Khaimah Government Media Office showcasing life, tourism and business in the emirate, using Vue 3, Nuxt 3 and TypeScript",
      "Built the Smashi TV Smart TV app for Tizen and webOS using HTML, CSS, JavaScript, Bootstrap and jQuery, optimized for resource-constrained devices, and worked directly with TV manufacturers to deploy it on in-store and consumer devices",
      "Built reusable, responsive UI components with JavaScript, TypeScript and Tailwind for consistent, scalable development",
    ],
    technologies: ["Vue 3", "Nuxt 3", "TypeScript", "Tailwind CSS", "jQuery", "Bootstrap"],
    link: "https://augustusmedia.com/",
    color: "#8b5cf6",
  },
];

export interface Project {
  name: string;
  tagline: string;
  description: string;
  technologies: string[];
  link?: string;
  highlights: string[];
  image: string;
  accentColor: string;
  badge?: string;
}

export const projects: Project[] = [
  {
    name: "Smashi Website",
    tagline: "MENA streaming & media platform",
    description:
      "A regional streaming and media platform for business, tech, sports and culture, with original shows, live sports and multi-device OTT distribution. Part of Augustus Media.",
    technologies: ["Vue 3", "Nuxt 3", "TypeScript", "JavaScript", "Tailwind CSS"],
    link: "https://smashi.tv/",
    image: "/screenshots/smashi-tv.webp",
    accentColor: "#8b5cf6",
    badge: "Full rebuild",
    highlights: [
      "Led the full rebuild into a fast, mobile-first Nuxt 3 app",
      "Shipped the discount campaign that drove a 240% increase in sales",
      "Serves web audiences alongside the Smashi smart TV and mobile apps",
    ],
  },
  {
    name: "Trasul Plus",
    tagline: "Gmail-like messaging for government",
    description:
      "An internal messaging platform used by 1,000+ Kuwait Ministry of Finance employees.",
    technologies: ["Vue 3", "Nuxt 4", "TypeScript", "JavaScript", "Tailwind CSS"],
    image: "/screenshots/trasul-plus.webp",
    accentColor: "#06b6d4",
    badge: "1,000+ users",
    highlights: [
      "Inbox management with threaded conversations and advanced filters",
      "File attachments, user delegations and entrustment workflows",
      "Built for daily, department-wide use across the Ministry",
    ],
  },
  {
    name: "Heart Of Rak",
    tagline: "Ras Al Khaimah Government Media Office",
    description:
      "A government-backed content platform showcasing life, tourism, business and community in Ras Al Khaimah for residents, visitors and investors.",
    technologies: ["Vue 3", "Nuxt 3", "TypeScript"],
    link: "https://heartofrak.com/",
    image: "/screenshots/heart-of-rak.webp",
    accentColor: "#f59e0b",
    badge: "Government",
    highlights: [
      "Public-facing platform for a government media office",
      "Content for three audiences: residents, visitors and investors",
      "Built with Nuxt 3 for fast, SEO-friendly page delivery",
    ],
  },
  {
    name: "Smashi TV App",
    tagline: "Smart TV app · Tizen & webOS",
    description:
      "A dedicated Smart TV app for Smashi TV, optimized for Samsung Tizen and LG webOS.",
    technologies: ["HTML", "CSS", "JavaScript", "jQuery", "Bootstrap"],
    image: "/screenshots/smashi-tv-app.webp",
    accentColor: "#6366f1",
    badge: "Shipped on TVs",
    highlights: [
      "Worked directly with TV manufacturers to onboard and deploy the app",
      "Runs on in-store and consumer devices",
      "Tuned for performance on resource-constrained TV hardware",
    ],
  },
  {
    name: "Luftborn Internal HR",
    tagline: "HR management system",
    description:
      "An internal HR system covering PTO, time logging, employee management, role-based access, approval workflows and an employee directory.",
    technologies: ["Angular", "TypeScript", "Tailwind CSS"],
    link: "https://www.luftborn.com/",
    image: "/screenshots/luftborn-hr.webp",
    accentColor: "#ec4899",
    badge: "Enterprise",
    highlights: [
      "PTO tracking, time logging and employee lifecycle modules",
      "Role-based access with multi-step approval workflows",
      "Employee directory and employee management views",
    ],
  },
  {
    name: "E-Tendering",
    tagline: "Government procurement platform",
    description:
      "A government e-Tendering platform supporting tender creation, bid submission, evaluation committees and procurement workflows.",
    technologies: ["Vue 3", "Nuxt 4", "TypeScript", "JavaScript"],
    image: "/screenshots/e-tendering.webp",
    accentColor: "#10b981",
    badge: "Government",
    highlights: [
      "Tender creation and structured bid submission",
      "Evaluation committee workflows",
      "End-to-end procurement process, digitized",
    ],
  },
];

export interface Skill {
  name: string;
  icon?: string;
  color: string;
}

export interface SkillCategory {
  title: string;
  skills: Skill[];
}

const devicon = (path: string) =>
  `https://cdn.jsdelivr.net/gh/devicons/devicon/icons/${path}`;

export const skillCategories: SkillCategory[] = [
  {
    title: "Vue Ecosystem",
    skills: [
      { name: "Vue 3", icon: devicon("vuejs/vuejs-original.svg"), color: "#42b883" },
      { name: "Nuxt 3/4", icon: devicon("nuxtjs/nuxtjs-original.svg"), color: "#00dc82" },
      { name: "Nuxt UI", color: "#00dc82" },
      { name: "Vuetify", icon: devicon("vuetify/vuetify-original.svg"), color: "#1867c0" },
    ],
  },
  {
    title: "Languages",
    skills: [
      { name: "TypeScript", icon: devicon("typescript/typescript-original.svg"), color: "#3178c6" },
      { name: "JavaScript (ES6+)", icon: devicon("javascript/javascript-original.svg"), color: "#f7df1e" },
      { name: "HTML5", icon: devicon("html5/html5-original.svg"), color: "#e34f26" },
      { name: "CSS3", icon: devicon("css3/css3-original.svg"), color: "#1572b6" },
    ],
  },
  {
    title: "Styling",
    skills: [
      { name: "Tailwind CSS", icon: devicon("tailwindcss/tailwindcss-original.svg"), color: "#38bdf8" },
      { name: "shadcn/ui", color: "#e2e8f0" },
      { name: "Bootstrap", icon: devicon("bootstrap/bootstrap-original.svg"), color: "#7952b3" },
    ],
  },
  {
    title: "Also Worked With",
    skills: [
      { name: "Angular", icon: devicon("angular/angular-original.svg"), color: "#dd0031" },
      { name: "React", icon: devicon("react/react-original.svg"), color: "#61dafb" },
      { name: "jQuery", icon: devicon("jquery/jquery-original.svg"), color: "#0769ad" },
      { name: "Smart TV (Tizen, webOS)", color: "#6366f1" },
    ],
  },
  {
    title: "Tools",
    skills: [
      { name: "Git", icon: devicon("git/git-original.svg"), color: "#f05032" },
      { name: "Azure DevOps", icon: devicon("azure/azure-original.svg"), color: "#0078d4" },
      { name: "REST APIs", color: "#94a3b8" },
    ],
  },
  {
    title: "Concepts",
    skills: [
      { name: "SPA", color: "#f59e0b" },
      { name: "SSR", color: "#f59e0b" },
      { name: "SSG", color: "#f59e0b" },
      { name: "CSR", color: "#f59e0b" },
      { name: "Component Architecture", color: "#f59e0b" },
      { name: "Responsive Design", color: "#f59e0b" },
      { name: "Performance Optimization", color: "#f59e0b" },
    ],
  },
];

export const education = {
  school: "Cairo University",
  faculty: "Faculty of Computers and Artificial Intelligence",
  degree: "Bachelor's degree",
  period: "September 2018 – July 2022",
};

export const certifications = [
  {
    name: "Vue: The Complete Guide",
    detail: "Router & Composition API",
    issuer: "Udemy",
    link: "https://www.udemy.com/certificate/UC-ba9adfc6-189a-43b3-864c-8fa7861dabd0/",
  },
  {
    name: "EF SET English Certificate",
    detail: "C2 Proficient",
    issuer: "EF SET",
    link: "https://cert.efset.org/XXT5sH",
  },
];

export const languages = [
  { name: "English", level: "C2 · EF SET certified", score: 100 },
  { name: "Arabic", level: "Native", score: 100 },
  { name: "German", level: "Basic", score: 25 },
];
