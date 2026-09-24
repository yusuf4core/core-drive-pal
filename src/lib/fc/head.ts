export const pageHead = (title: string, description: string) => () => ({
  meta: [
    { title: `${title} · 4Core Fuel Companion` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} · 4Core Fuel Companion` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
});
