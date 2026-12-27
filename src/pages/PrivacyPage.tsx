/** /privacy: what Fini keeps, in plain words. Keep it true to the code: update it
 *  whenever accountStore, moodSources or an outside service changes. */
import { HelpEmail, PolicyPage, PolicySection } from "../components/PolicyPage";

export function PrivacyPage() {
  return (
    <PolicyPage title="Privacy policy" updated="27 December 2026">
      <PolicySection title="The short version">
        <p>If you make an account, Finiboo stores your name, your email address, the Finiboos you chose and your friendship with them. We don't show adverts, use tracking tools or sell your information.</p>
        <p>Finiboo is run by Ed Fornieles Studios, Ltd. in the UK. You can reach us at <HelpEmail />.</p>
      </PolicySection>

      <PolicySection title="What we store in your account">
        <ul>
          <li><b>Your email address</b>, so you can log in.</li>
          <li><b>Your name</b>, if you log in with Google. Google also sends us your Google account ID and a link to your profile picture. We don't show these to other players.</li>
          <li><b>Your three chosen Finiboos</b>, so you can see them on another device.</li>
          <li><b>Your friendship with your Finiboos</b>: the names you give them, how you’ve cared for them, and their diary. The diary is written by the game about things you did together, and it can mention the team or place you linked. Only you can see these.</li>
          <li><b>The sports team or city you connect</b>, so your Finiboo feels the same on every device.</li>
          <li><b>Login records</b>, such as when you logged in and your internet (IP) address. These help keep accounts safe.</li>
          <li>Your weekly league points, how many battles you played and your three Finiboos, if you play while logged in. Other players in your league group see these under a made-up team name, never yours.</li>
        </ul>
        <p>We never see your Google password, and we can't read your Gmail, contacts or files. You can also log in with an email link, or play without an account.</p>
      </PolicySection>

      <PolicySection title="What stays on your device">
        <p>If you play without an account, everything stays in your browser. With an account, your browser still keeps your battle results, what you tell your Finiboos when you chat, and the nickname they call you. It also remembers that you're logged in.</p>
        <p>This stays in your browser after you log out. To remove it, clear the site data for fini.boo in your browser settings. If you do this without an account, your Finiboos will be lost.</p>
      </PolicySection>

      <PolicySection title="When you chat with your Finiboo">
        <p>What you type, and what your Finiboo knows about you two (such as its name, your battles, and what you linked it to), goes to Anthropic, whose AI writes the answer. We don't send them your email. We keep a count of today's messages, not the messages.</p>
        <p>If you use the microphone, your browser turns your voice into words. In most browsers that means the sound goes to whoever makes the browser, such as Google, Microsoft or Apple. We only receive the words.</p>
      </PolicySection>

      <PolicySection title="Your location">
        <p>Finiboo only uses your location if you connect a Finiboo to the weather near you and your browser asks you to allow it. Your location then goes to Open-Meteo, a weather service, to get the forecast. We don't save it. You can type a city instead, or turn location off in your browser at any time.</p>
      </PolicySection>

      <PolicySection title="If your Finiboo runs errands">
        <p>Errands are for over-18s. We ask for your date of birth and keep only whether you're 18 or over, not the date.</p>
        <p>What you ask for goes to Anthropic, whose AI works out what you want. Places you name go to OpenStreetMap to be found, and film searches go to Showtimes API. We don't send them your name or email.</p>
        <p>If you let your Finiboo buy things, we keep a list of what it asked to buy, from whom, the price and your answer. Your Finiboo never sees your card.</p>
      </PolicySection>

      <PolicySection title="Who helps us run Finiboo">
        <p>These services handle information so the site can work. Like any website you visit, they can see your IP address.</p>
        <ul>
          <li><b>Supabase</b> stores accounts, in Ireland.</li>
          <li><b>Google</b> handles Google login and provides our fonts and some 3D software.</li>
          <li><b>Vercel</b> and <b>Cloudflare</b> deliver the website and its pictures.</li>
          <li><b>Finiliar's own server</b> provides details about each Finiboo.</li>
          <li><b>Open-Meteo</b> and <b>TheSportsDB</b> are only contacted if you connect a Finiboo to them. They receive the city, location or team you chose, but not your name or email.</li>
          <li><b>Shopify</b> runs our shop. If you buy something, it handles your order and payment details.</li>
          <li>Discord is only contacted if you’re an adult and choose to link your account. We tell it your Finiboo’s family, check once whether you have our original holder role, and don’t keep your Discord details.</li>
        </ul>
        <p>Some of these companies work outside the UK, including in the United States.</p>
      </PolicySection>

      <PolicySection title="Under 18">
        <p>Finiboo is for people of 14 and over.</p>
        <p>Parents and guardians can email <HelpEmail /> to see or delete what we hold about their child.</p>
      </PolicySection>

      <PolicySection title="How long we keep it, and your choices">
        <p>We keep your account until you ask us to delete it. Email <HelpEmail /> from the address you log in with and we'll delete it within one month. Shop orders may need to be kept longer for tax records.</p>
        <p>You can also ask for a copy of your information, ask us to correct it, or object to how we use it. We use your account details to provide the account you asked for, and login records because we have a legitimate interest in keeping Finiboo secure.</p>
        <p>If you're unhappy with how we've handled your information, you can complain to the UK's Information Commissioner's Office at <a href="https://ico.org.uk/make-a-complaint/">ico.org.uk</a>.</p>
      </PolicySection>

      <PolicySection title="Changes">
        <p>If we change what we collect, we'll update this page and the date at the top.</p>
      </PolicySection>
    </PolicyPage>
  );
}
