import { useEffect } from "react";

import { Hero } from "../features/home/Hero";

export function HomePage() {
  useEffect(() => {
    document.title = "SecuLayer · Prompt injection, shown and stopped";
  }, []);

  return <Hero />;
}
