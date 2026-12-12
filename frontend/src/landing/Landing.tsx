import { SiteHeader } from "../ui/SiteHeader";
import { BoardPreview } from "./BoardPreview";
import "./landing.css";

export function Landing({ signedIn }: { signedIn: boolean }) {
  return <>
    <SiteHeader>
      {signedIn ? <a className="secondary-button" href="/board">Open board</a>
        : <a className="secondary-button" href="/sign-in">Sign in</a>}
    </SiteHeader>
    <main className="site-container landing-main">
      <section className="landing-hero" aria-labelledby="landing-heading">
        <h1 id="landing-heading">Your tasks, in order.</h1>
        <p>A private board to plan your day and track what’s done.</p>
        <a className="primary-button" href={signedIn ? "/board" : "/register"}>
          {signedIn ? "Open your board" : "Create your board"}
        </a>
      </section>
      <BoardPreview />
    </main>
  </>;
}
