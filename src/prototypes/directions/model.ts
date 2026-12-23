export const sampleTasks = [
  {
    id: "project",
    title: "Outline your next project",
    detail: "Turn an interesting problem into a one-page build brief.",
    category: "Build",
    time: "First",
    done: false,
  },
  {
    id: "learn",
    title: "Revisit attention mechanisms",
    detail: "Explain the idea in your own words, then try a small exercise.",
    category: "Learn",
    time: "Next",
    done: false,
  },
  {
    id: "career",
    title: "Prepare an application checklist",
    detail: "Collect the links and documents you want ready.",
    category: "Career",
    time: "Later",
    done: false,
  },
];
export type StudyTask = (typeof sampleTasks)[number];
export type StudyView = "today" | "focus" | "modules";
export type DirectionProps = {
  name: string;
  tasks: StudyTask[];
  view: StudyView;
  setView: (view: StudyView) => void;
  toggle: (id: string) => void;
  read: () => void;
};
export const sampleModules = [
  "Briefing",
  "Project Sentinel",
  "Opportunity Radar",
  "AI Intelligence Feed",
  "Finance & IPO",
  "Release Radar",
  "Price Watcher",
  "Research Paper Scout",
  "Uptime Guardian",
  "Subscription Guardian",
  "Domain & Deployment",
];
