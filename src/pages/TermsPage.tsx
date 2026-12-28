/** /terms: the rules for the crypto-free game, written so children can read them.
 *  Linked from the footer, sign-up and the first-visit TermsGate. */
import { Link } from "react-router-dom";
import { HelpEmail, PolicyPage, PolicySection } from "../components/PolicyPage";

export function TermsPage() {
  return (
    <PolicyPage title="The Finiboo rules" updated="27 December 2026">
      <PolicySection title="Hello">
        <p>These are the terms for using Finiboo. They say what you can expect from us, and what we ask from you. By playing, you agree to them.</p>
        <p>Finiboo is for people of 14 and over. If you're under 18, read these with a parent or guardian.</p>
      </PolicySection>

      <PolicySection title="Playing is free">
        <p>You can choose your three Finiboos, look after them and battle without paying anything. You don't need an account to start.</p>
        <p>Any points or prizes in the game are just for fun. They aren't real money, and you can't buy them, sell them or swap them for money.</p>
      </PolicySection>

      <PolicySection title="Your Finiboos">
        <p>Your Finiboos are digital friends that live in the game. You can name them, care for them and play with them. We own the characters and artwork, so please don't sell them or use them to make things to sell. If you'd like to make a game with them, <Link to="/make">get the pack</Link> and follow the rules inside it.</p>
        <p>The paintings of London, New York, Shanghai and Berlin were made with elevenlabs.io.</p>
        <p>If you play without an account, your Finiboos are only saved in your browser. Clearing your browser can lose them.</p>
      </PolicySection>

      <PolicySection title="Be kind and play fair">
        <ul>
          <li>Choose kind names. Don't use rude or hurtful words.</li>
          <li>Keep private things private. Don't put your full name, address, school or phone number in a Finiboo's name.</li>
          <li>Don't cheat, break the game on purpose or use someone else's account.</li>
          <li>If something looks broken or makes you feel uncomfortable, tell a grown-up and email <HelpEmail />.</li>
        </ul>
        <p>If someone keeps breaking these rules, we may close their account.</p>
      </PolicySection>

      <PolicySection title="The shop">
        <p>Our shop sells real things, like plushies and T-shirts, for real money. You must be 18 or over to buy something, so ask a grown-up to do it for you.</p>
        <p>You don't need to buy anything to play.</p>
      </PolicySection>

      <PolicySection title="When things change">
        <p>Finiboo is still growing. We may change, fix or remove parts of the game, and sometimes it might not work. We'll try not to lose your Finiboos, but we can't promise it will never happen.</p>
        <p>Weather, scores, prices and everything else a Finiboo can be linked to come from other people and can be late or wrong. Share and coin prices are there so a Finiboo can feel them. They aren't advice, and you can't buy anything with them here.</p>
        <p>If we change these rules, we'll update this page and the date at the top.</p>
      </PolicySection>

      <PolicySection title="For parents and guardians">
        <p>Finiboo is run by Ed Fornieles Studios, Ltd. in the UK. The game has no adverts, no chat between players and nothing to buy inside it. The shop is separate.</p>
        <p>You can ask us to close your child's account at any time by emailing <HelpEmail />. Our <Link to="/privacy">privacy policy</Link> explains what we store.</p>
        <p>Nothing here takes away the legal rights you or your child have, including your rights when you buy from us. The law of England and Wales applies to these terms. If you live somewhere else, you keep any protection your local law gives you.</p>
      </PolicySection>
    </PolicyPage>
  );
}
