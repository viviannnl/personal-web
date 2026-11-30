// Content for the paper world (public/paper): the same VivOS data, served as JSON so the
// static three.js page and the desktop never drift apart. Built once at build time.
import {
  BLOG_POSTS,
  LINKS,
  PICK_TABS,
  PIANO_VIDEOS,
  PODCAST_EMBED,
  PROJECTS,
  VIV,
} from "@/os/data";

export const dynamic = "force-static";

export function GET() {
  return Response.json({
    viv: VIV,
    projects: PROJECTS,
    posts: BLOG_POSTS,
    piano: PIANO_VIDEOS,
    podcast: PODCAST_EMBED,
    picks: PICK_TABS,
    links: LINKS,
  });
}
