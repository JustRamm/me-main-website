import { useEffect } from "react";

const DEFAULTS = {
  title: "Mind Empowered | Mental Health Awareness & Youth Empowerment",
  description:
    "Mind Empowered (ME) is a charitable organization in India dedicated to mental health awareness, emotional resilience, and youth empowerment.",
  image: "https://mind-empowered.org/brand/logo.jpeg",
  url: "https://mind-empowered.org/",
};

function setMetaTag(selector, attrName, attrValue, content) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

/**
 * Dynamically updates document.title, description, canonical URL, OpenGraph, and Twitter tags.
 * Restores defaults when the page unmounts.
 */
export function usePageMeta({ title, description, image, url } = {}) {
  useEffect(() => {
    const resolvedTitle = title ? `${title} | Mind Empowered` : DEFAULTS.title;
    const resolvedDesc = (description || DEFAULTS.description).slice(0, 200);
    const resolvedImage = image || DEFAULTS.image;
    const resolvedUrl = url || window.location.href;

    document.title = resolvedTitle;

    setMetaTag('meta[name="title"]', "name", "title", resolvedTitle);
    setMetaTag('meta[name="description"]', "name", "description", resolvedDesc);

    setMetaTag('meta[property="og:title"]', "property", "og:title", resolvedTitle);
    setMetaTag('meta[property="og:description"]', "property", "og:description", resolvedDesc);
    setMetaTag('meta[property="og:image"]', "property", "og:image", resolvedImage);
    setMetaTag('meta[property="og:url"]', "property", "og:url", resolvedUrl);

    setMetaTag('meta[property="twitter:title"]', "property", "twitter:title", resolvedTitle);
    setMetaTag('meta[property="twitter:description"]', "property", "twitter:description", resolvedDesc);
    setMetaTag('meta[property="twitter:image"]', "property", "twitter:image", resolvedImage);
    setMetaTag('meta[property="twitter:url"]', "property", "twitter:url", resolvedUrl);

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (canonical) {
      canonical.setAttribute("href", resolvedUrl);
    }

    return () => {
      document.title = DEFAULTS.title;
      setMetaTag('meta[name="title"]', "name", "title", DEFAULTS.title);
      setMetaTag('meta[name="description"]', "name", "description", DEFAULTS.description);
      setMetaTag('meta[property="og:title"]', "property", "og:title", DEFAULTS.title);
      setMetaTag('meta[property="og:description"]', "property", "og:description", DEFAULTS.description);
      setMetaTag('meta[property="og:image"]', "property", "og:image", DEFAULTS.image);
      setMetaTag('meta[property="og:url"]', "property", "og:url", DEFAULTS.url);
      setMetaTag('meta[property="twitter:title"]', "property", "twitter:title", DEFAULTS.title);
      setMetaTag('meta[property="twitter:description"]', "property", "twitter:description", DEFAULTS.description);
      setMetaTag('meta[property="twitter:image"]', "property", "twitter:image", DEFAULTS.image);
      setMetaTag('meta[property="twitter:url"]', "property", "twitter:url", DEFAULTS.url);
      if (canonical) canonical.setAttribute("href", DEFAULTS.url);
    };
  }, [title, description, image, url]);
}
