/** /privacy: what Fini keeps, in plain words. Keep it true to the code: update it
 *  whenever accountStore, moodSources or an outside service changes. */
import { useState } from "react";
import { Link } from "react-router-dom";
import { isCounted, setCounted } from "../lib/visits";
import { HelpEmail, PolicyPage, PolicySection } from "../components/PolicyPage";

function VisitSwitch() {
  const [on, setOn] = useState(isCounted);
  return (
    <label className="policy-switch">
      <input type="checkbox" checked={on} onChange={(e) => { setCounted(e.target.checked); setOn(isCounted()); }} />
      Count my visits from this browser
    </label>
  );
}

export function PrivacyPage() {
  return (
    <PolicyPage title="Privacy policy" updated="29 December 2026">
      <PolicySection title="The short version">
        <p>If you make an account, Finiboo stores your name, your email address, your Finiboos and how you look after them. We don't show adverts, follow you around the web or sell your information. We count how many people visit and come back, without knowing who they are.</p>
        <p>Finiboo is run by Ed Fornieles Studios, Ltd. in the UK. You can reach us at <HelpEmail />.</p>
      </PolicySection>

      <PolicySection title="What we store in your account">
        <ul>
          <li><b>Your email address</b>, so you can log in.</li>
          <li><b>Your name</b>, if you log in with Google. Google also sends us your Google account ID and a link to your profile picture. We don't show these to other players.</li>
          <li><b>Your Finiboos and stars</b>: the cards you own, your team of three and your favourite, so you can see them on another device.</li>
          <li><b>How you look after them</b>: the names you give them, their treats, accessories and energy, how close you are, and your daily gift and jobs. Only you can see these.</li>
          <li><b>What your Finiboos remember about you</b>, if you've said they can: short notes from your chats, such as a hobby or a day you're looking forward to. Not the chats themselves.</li>
          <li><b>Your swaps</b>: the offers you make and the cards you've swapped. Anyone with the link to an offer can see the two cards in it, but not who made it.</li>
          <li><b>How many chat messages you've sent today</b>, because there is a daily limit. We keep the count, not the messages.</li>
          <li><b>The sports team or city you connect</b>, so your Finiboo feels the same on every device.</li>
          <li><b>Login records</b>, such as when you logged in and your internet (IP) address. These help keep accounts safe.</li>
          <li>Your weekly league points, how many battles you played and your three Finiboos, if you play while logged in. Other players in your league group see these under a made-up team name, never yours.</li>
        </ul>
        <p>We never see your Google password, and we can't read your Gmail, contacts or files. You can also log in with an email link, or play without an account.</p>
      </PolicySection>

      <PolicySection title="What stays on your device">
        <p>If you play without an account, everything stays in your browser, apart from what you type when you chat and the visit totals described below. With an account, your browser still keeps your battle results, your Finiboos' diary, the last few lines of your chats, and the nickname they call you. It also remembers that you're logged in.</p>
        <p>This stays in your browser after you log out. To remove it, clear the site data for fini.boo in your browser settings. If you do this without an account, your Finiboos will be lost.</p>
      </PolicySection>

      <PolicySection title="Counting visits">
        <p>We want to know whether people who try Finiboo come back, so we can make it better. To do that, we save a small note on your device: when you first came, and what you've already been counted for.</p>
        <p>Your browser then tells us to add one to a daily total, up to five times in all: when you first come, give your first spark, send your first link, return the next day, and return a week later. Each message says which total to add to and the day you first came. It doesn't include your name, your account or a code for your device. Our servers see your internet (IP) address, as any website's do, but we don't store it with the totals.</p>
        <p>We only use this to improve Finiboo. We don't count you if your browser asks websites not to track you.</p>
        <VisitSwitch />
        <p><b>In the app.</b> The app counts in the same way. Your phone keeps the day you first opened Finiboo, the day you first put the widget on your home screen, and what you've already been counted for. It tells us to add one to a daily total when you first open the app, give your first spark, first sign in, or first add the widget. It does the same if you open the app, or still have the widget, the next day and a week later. We don't receive your name, your account or a code for your phone. You can turn this off in the app's settings.</p>
      </PolicySection>

      <PolicySection title="When you chat with your Finiboo">
        <p>What you type, and what your Finiboo knows about you two (such as its name, your battles, and what you linked it to), goes to Anthropic, whose AI writes the answer. We don't send them your email.</p>
        <p>The first time you tell your Finiboo something it would like to remember, it asks if it can. If you say no, it keeps no notes about you. If you say yes, it writes short notes, such as "Learning the drums", and uses them in later chats. They go to Anthropic with your messages so the answer can use them.</p>
        <p>You can read, change and delete every note on <Link to="/memory">What they remember about you</Link>, or turn remembering off, which deletes them all. With an account the notes are stored there. Without one they stay in your browser. Nobody else playing Finiboo can see them. We don't use them for adverts, and we don't sell them.</p>
        <p>Finiboos are told never to note your full name, school, address or contact details, or anything about health, sexuality, religion, politics or other people's private business, and a filter checks each note. No filter catches everything, so please don't tell your Finiboo things you want kept private. Notes about plans are deleted two weeks after the day, and notes about what's going on lately after about six weeks, the next time you visit. The rest stay until you delete them or your account.</p>
        <p>You can send a few messages without an account. To keep that fair, we count how many come from your internet connection each day. We store the count under a scrambled code that changes every day, not your internet (IP) address, and delete it once the next day's chats begin.</p>
        <p>Before your first chat we ask roughly how old you are: 14 to 17, 18 to 29, or 30 and over. You don't have to say. Your answer changes how your Finiboo talks, not what is safe to talk about. It is kept in your browser, not in your account, and goes to Anthropic with your messages. You can change it on your Finiboo's page.</p>
        <p>If you use the microphone, your browser turns your voice into words. In most browsers that means the sound goes to whoever makes the browser, such as Google, Microsoft or Apple. We only receive the words. Once you press the microphone it stays on for a back and forth, and pauses while your Finiboo answers. On a computer, your browser then only checks how loud it is, so that you can talk over your Finiboo. That sound isn't kept or sent anywhere. It goes off when you press it again, leave the page, or stay quiet for a while.</p>
      </PolicySection>

      <PolicySection title="If you bring up a Finiboo with a friend">
        <p>You can share one Finiboo with someone who opens your private link. Each link works once, for one person, and stops after two weeks. There is no way to search for people, and nobody can ask to join.</p>
        <p>We store what each of you does with it (such as a race, or a cup of cocoa) and what you said you're good at. You can both see all of that, by the made-up name your Finiboo gives each of you. We don't show either of you the other's name or email.</p>
        <p><b>Your messages.</b> What you type to each other, and your answers to your Finiboo's questions, are stored so that you can both read them, and are never sent to an AI. We delete them after 30 days, the next time either of you writes. You can take back anything you said, or switch messages off. We don't read them, with one exception: if one of you reports a message, we get a copy of it and the five before it, and who sent them, so that we can act on it. Links, email addresses and phone numbers aren't allowed.</p>
        <p>Your own Finiboos, what you say to them, their notes about you and their diaries are never shown to your friend. Things you did with the shared Finiboo are deleted after a week, as you go on playing. You can stop sharing at any time. You then each keep the Finiboo, separately, and your messages to each other are deleted. Deleting your account takes you out of it.</p>
      </PolicySection>

      <PolicySection title="If you ask to hear about the app">
        <p>We keep the email address you leave on the home page, and when you left it, to send you one email when the app is out. You don't need an account. We only use it for that, and we delete the list afterwards. Email <HelpEmail /> to be taken off sooner.</p>
      </PolicySection>

      <PolicySection title="If you send a postcard">
        <p>Your browser makes the postcard on your device, and we don't keep a copy. It says what happened, the day, your Finiboo's name and, for a match, the teams and the score. It never says anything you told your Finiboo.</p>
        <p>Your town is left off unless you tick the box to write it on. Anyone who gets the postcard, or its link, can read what's on it and pass it on.</p>
      </PolicySection>

      <PolicySection title="If you send us a game">
        <p>We keep its name, link, line and picture with your account, and what we wrote back. Only you and we can see them, unless the game goes into Finiboo.</p>
      </PolicySection>

      <PolicySection title="If you send us something you made in 3D">
        <p>We keep the file, what you called it, its size and the made-up name you gave with your account, and what we wrote back. Before it's sent, your browser takes out the notes your 3D program left in it, and where and when any photos on it were taken.</p>
        <p>Only you and we can see it, unless we say yes. Then the file, what it's called and the made-up name go into the developer pack, which is public and kept on GitHub. You can take it back on <Link to="/make/thing">the page you sent it from</Link>, and it comes out of the next version. We can't get back copies people already have. It comes out if you delete your account too.</p>
      </PolicySection>

      <PolicySection title="Your location">
        <p>Finiboo only uses your location if you connect a Finiboo to the weather near you and your browser asks you to allow it. Roughly where you are, to about a kilometre, then goes to our server, which asks MET Norway, Norway's weather service, for the forecast. We don't save where you are, or tell MET Norway who is asking. You can type a city instead, or turn location off in your browser at any time.</p>
      </PolicySection>

      <PolicySection title="Who helps us run Finiboo">
        <p>These services handle information so the site can work. Like any website you visit, they can see your IP address.</p>
        <ul>
          <li><b>Supabase</b> stores accounts, the emails of people waiting for the app, the games and 3D things people send us, and the visit and app totals, in Ireland.</li>
          <li><b>Google</b> handles Google login and provides our fonts and some 3D software.</li>
          <li><b>Vercel</b> and <b>Cloudflare</b> deliver the website and its pictures.</li>
          <li><b>Finiliar's own server</b> provides details about each Finiboo.</li>
          <li><b>SportScore</b> and <b>TheSportsDB</b> (teams), <b>Yahoo Finance</b> (companies), <b>CoinGecko</b> (coin prices), <b>Wikipedia</b> (what people are reading about), <b>NOAA</b> (northern lights), the <b>US Geological Survey</b> (earthquakes) and <b>wheretheiss.at</b> (the Space Station) are only contacted if you link a Finiboo to them, or look at them while choosing. They receive what you typed or chose, such as a city, a team or a company, but not your name or email. When you talk to a Finiboo about a football or basketball team, <b>SportScore</b> is asked for that team's results, and receives the team's name but not what you said.</li>
          <li>The weather comes from <a href="https://www.met.no/en">MET Norway</a>, and the list of towns from <a href="https://www.geonames.org">GeoNames</a> (both <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), told in our own words. The waves are data provided by PacIOOS (<a href="https://www.pacioos.org">www.pacioos.org</a>), which is a part of the U.S. Integrated Ocean Observing System (IOOS®). Our server asks for both, and sends only where the town or beach is. Your browser remembers the last week's weather over the towns you link, for your Finiboo's diary.</li>
          <li>The day's news that Finiboos talk about comes from Wikipedia's <a href="https://en.wikipedia.org/wiki/Portal:Current_events">current events pages</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>), told in their own words. Our server fetches it, and sends nothing about you.</li>
          <li><b>Shopify</b> runs our shop. If you buy something, it handles your order and payment details.</li>
          <li>Discord is only contacted if you’re an adult and choose to link your account. We tell it your Finiboo’s family, check once whether you have our original holder role, and don’t keep your Discord details.</li>
        </ul>
        <p><b>In the app</b>, these are only contacted if you connect a Finiboo to them. Like any website, they can see your internet (IP) address. They don't get your name or email.</p>
        <ul>
          <li><b>MET Norway</b> gives us the weather. It receives roughly where the town you picked is, to about a kilometre. For a town in the United States, the <b>National Weather Service</b> receives it too, for warnings. The app never asks your phone where you are, and looks up towns on the phone itself.</li>
          <li><b>SportScore</b> gives us the scores. It receives the name of your team.</li>
        </ul>
        <p>Finiboos that aren't already in the app are downloaded from fini.boo.</p>
        <p>Some of these companies work outside the UK, including in the United States.</p>
      </PolicySection>

      <PolicySection title="Under 18">
        <p>Finiboo is for people of 14 and over.</p>
        <p>Parents and guardians can email <HelpEmail /> to see or delete what we hold about their child.</p>
      </PolicySection>

      {/* The app stores are given this address, fini.boo/privacy#delete. */}
      <PolicySection id="delete" title="Delete your Finiboo account">
        <p>In the Finiboo app, open Settings, then Your account, then Delete my account. If that doesn't work yet, or you don't have the app, email <HelpEmail /> from the address you log in with, and we'll delete it within one month. This deletes your account, your Finiboos, stars and treats, any games you sent us with their pictures, and any 3D things you sent us. If one is in the developer pack, it comes out of the next version. Shop orders may need to be kept longer for tax records.</p>
      </PolicySection>

      <PolicySection title="How long we keep it, and your choices">
        <p>We keep your account until you delete it or ask us to.</p>
        <p>You can also ask for a copy of your information, ask us to correct it, or object to how we use it. We use your account details to provide the account you asked for, and login records because we have a legitimate interest in keeping Finiboo secure.</p>
        <p>If you're unhappy with how we've handled your information, you can complain to the UK's Information Commissioner's Office at <a href="https://ico.org.uk/make-a-complaint/">ico.org.uk</a>.</p>
      </PolicySection>

      <PolicySection title="Changes">
        <p>If we change what we collect, we'll update this page and the date at the top.</p>
      </PolicySection>
    </PolicyPage>
  );
}
