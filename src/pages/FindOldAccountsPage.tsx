import { useEffect } from 'react'
import { Link } from 'react-router'
import { Footer } from '../sections/Footer'

// Search-engine title/description for this page live in scripts/prerender.mjs.
const PAGE_TITLE = 'How to Find Your Old Usernames and Forgotten Accounts | EchoTrace'

export function FindOldAccountsPage() {
  useEffect(() => {
    const previousTitle = document.title
    document.title = PAGE_TITLE
    return () => { document.title = previousTitle }
  }, [])

  return (
    <div className="min-h-screen bg-midnight text-slate-300">
      <main className="px-5 pb-24 pt-10">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <Link to="/" className="text-2xl font-semibold text-white">EchoTrace</Link>
          <Link to="/login" className="text-body-s text-cyan-300 underline underline-offset-4 hover:text-cyan-200">Sign in</Link>
        </div>
        <article className="mx-auto max-w-3xl">
          <p className="mt-16 text-label uppercase tracking-[0.16em] text-cyan-300">Guide</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white md:text-6xl">How to Find Your Old Usernames and Forgotten Accounts</h1>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">The fastest way to find an old account is to search your email for the welcome message you got when you signed up. If that doesn't work, check your saved passwords, then look at which sites you joined using Google or Apple.</p>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">Here are seven ways to do it. They're all free, and you can do them yourself.</p>
          <h2 className="mt-14 text-2xl font-semibold text-white">1. Search your email for sign-up messages</h2>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">Most sites send an email when you join, and it often includes your username. Try searching your inbox for these phrases, one at a time:</p>
          <ul className="mt-4 list-disc space-y-2 pl-6 text-body-m leading-relaxed text-slate-300">
            <li><code className="break-words rounded bg-night-raised px-1.5 py-0.5 text-[0.9em] text-slate-100">&quot;welcome to&quot;</code></li>
            <li><code className="break-words rounded bg-night-raised px-1.5 py-0.5 text-[0.9em] text-slate-100">&quot;verify your email&quot;</code></li>
            <li><code className="break-words rounded bg-night-raised px-1.5 py-0.5 text-[0.9em] text-slate-100">&quot;confirm your account&quot;</code></li>
            <li><code className="break-words rounded bg-night-raised px-1.5 py-0.5 text-[0.9em] text-slate-100">&quot;your username&quot;</code></li>
            <li><code className="break-words rounded bg-night-raised px-1.5 py-0.5 text-[0.9em] text-slate-100">&quot;reset your password&quot;</code></li>
            <li><code className="break-words rounded bg-night-raised px-1.5 py-0.5 text-[0.9em] text-slate-100">unsubscribe</code></li>
          </ul>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">In Gmail, you can also search by date and include spam and trash. This example looks for welcome emails from 2010 through 2014:</p>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300"><code className="break-words rounded bg-night-raised px-1.5 py-0.5 text-[0.9em] text-slate-100">in:anywhere &quot;welcome to&quot; after:2010/01/01 before:2015/01/01</code></p>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">Do this for every email address you can still open, including old school and work ones if you're still allowed to use them.</p>
          <h2 className="mt-14 text-2xl font-semibold text-white">2. Check the passwords your browser saved</h2>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">Your browser may have been keeping a list for years. Each saved password usually shows the website and the username you used.</p>
          <ul className="mt-4 list-disc space-y-2 pl-6 text-body-m leading-relaxed text-slate-300">
            <li><strong className="font-semibold text-white">Google Chrome:</strong> open the menu, choose <em>Passwords and autofill</em>, then <em>Google Password Manager</em>.</li>
            <li><strong className="font-semibold text-white">Other browsers:</strong> open Settings and search for &quot;passwords.&quot;</li>
            <li><strong className="font-semibold text-white">Password apps:</strong> check any you've used, even if you stopped using them.</li>
          </ul>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">Look on old computers and phones too. They may have logins that never made it to your newer ones.</p>
          <h2 className="mt-14 text-2xl font-semibold text-white">3. See where you signed in with Google or Apple</h2>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">If you clicked &quot;Sign in with Google&quot; or &quot;Sign in with Apple,&quot; you may never have made a password. Those accounts won't be in your saved passwords, but Google and Apple keep a list.</p>
          <ul className="mt-4 list-disc space-y-2 pl-6 text-body-m leading-relaxed text-slate-300">
            <li><strong className="font-semibold text-white">Google:</strong> go to your <a className="text-cyan-300 underline underline-offset-4 hover:text-cyan-200" href="https://myaccount.google.com/connections">Google Account's linked apps page</a> and choose <em>Sign in with Google</em>.</li>
            <li><strong className="font-semibold text-white">Apple, on an iPhone or iPad:</strong> open Settings, tap your name, then tap <em>Sign in with Apple</em>.</li>
            <li><strong className="font-semibold text-white">Apple, on the web:</strong> sign in at <a className="text-cyan-300 underline underline-offset-4 hover:text-cyan-200" href="https://account.apple.com">account.apple.com</a>, then go to <em>Sign-In &amp; Security</em>.</li>
          </ul>
          <h2 className="mt-14 text-2xl font-semibold text-white">4. Write down every username you remember</h2>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">People tend to reuse names, so one old username can lead you to several accounts. These questions can help jog your memory:</p>
          <ul className="mt-4 list-disc space-y-2 pl-6 text-body-m leading-relaxed text-slate-300">
            <li>What was the first part of your first email address?</li>
            <li>What name did you use in games or chat rooms?</li>
            <li>Did you add a birth year, a lucky number, or an underscore?</li>
            <li>What bands, teams, pets, or cars were you into back then?</li>
            <li>What do old friends remember calling you online?</li>
          </ul>
          <h2 className="mt-14 text-2xl font-semibold text-white">5. Search for your old usernames</h2>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">Type each username into a search engine with quotation marks around it, like <code className="break-words rounded bg-night-raised px-1.5 py-0.5 text-[0.9em] text-slate-100">&quot;skaterfan88&quot;</code>. The quotes ask for that exact name. If you get too many results, add a word such as <code className="break-words rounded bg-night-raised px-1.5 py-0.5 text-[0.9em] text-slate-100">forum</code>, <code className="break-words rounded bg-night-raised px-1.5 py-0.5 text-[0.9em] text-slate-100">profile</code>, or the name of a site.</p>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">You can also use <a className="text-cyan-300 underline underline-offset-4 hover:text-cyan-200" href="https://whatsmyname.app">WhatsMyName</a>, a free tool that checks many websites for a username.</p>
          <div className="mt-8 border border-night-border bg-night p-5 [&>p]:mt-0">
          <p className="mt-4 text-body-m leading-relaxed text-slate-300"><strong className="font-semibold text-white">A match doesn't prove it's yours.</strong> Someone else may have picked the same name. Look for details you recognize, such as a photo, a date, or something you wrote. Only look up your own names, and never try to get into an account that isn't yours.</p>
          </div>
          <h2 className="mt-14 text-2xl font-semibold text-white">6. Check whether your email was in a data breach</h2>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300"><a className="text-cyan-300 underline underline-offset-4 hover:text-cyan-200" href="https://haveibeenpwned.com">Have I Been Pwned</a> is a free site that tells you if your email address showed up in a known data breach. The results name the site that was breached, which may remind you of an account you forgot.</p>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">If you find one, change that password. Change it anywhere else you used it, too.</p>
          <h2 className="mt-14 text-2xl font-semibold text-white">7. Look for sites that no longer exist</h2>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">If the website shut down, the <a className="text-cyan-300 underline underline-offset-4 hover:text-cyan-200" href="https://web.archive.org">Wayback Machine</a> may have saved a copy of its public pages. Enter the site's address, or your old profile's address if you remember it, and pick a year.</p>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">It doesn't save everything, and it can't show private messages or anything that was behind a login.</p>
          <h2 className="mt-14 text-2xl font-semibold text-white">What to do when you find an old account</h2>
          <ol className="mt-4 list-decimal space-y-3 pl-6 text-body-m leading-relaxed text-slate-300">
            <li><strong className="font-semibold text-white">Get back in.</strong> Use the site's &quot;Forgot password&quot; link. If it goes to an email you've lost, try recovering that email account first.</li>
            <li><strong className="font-semibold text-white">Save what matters.</strong> Download your photos, posts, and messages before you change anything.</li>
            <li><strong className="font-semibold text-white">Decide whether to keep it.</strong> If you keep it, give it a new password that you don't use anywhere else. If you don't need it, delete it.</li>
            <li><strong className="font-semibold text-white">Write it down.</strong> Note the site, the username, and roughly when you used it, so you don't have to search again.</li>
          </ol>
          <h2 className="mt-14 text-2xl font-semibold text-white">An easier way to keep track of it all</h2>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">You can do everything above with a notebook. If you'd like help putting it together, that's what EchoTrace is for.</p>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">You import your saved logins or a copy of your mailbox. EchoTrace looks through it in your browser and shows you possible accounts, along with where each one came from. You decide what's really yours, and it builds a timeline of your online history.</p>
          <ul className="mt-4 list-disc space-y-2 pl-6 text-body-m leading-relaxed text-slate-300">
            <li>Your passwords are never stored or sent.</li>
            <li>Nothing is added until you approve it.</li>
            <li>You can export or delete your records.</li>
            <li>It's only for your own history. It isn't a tool for looking up other people.</li>
          </ul>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">You can start free with limited findings. Seeing everything is a one-time $19.99.</p>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300"><Link to="/signup" className="inline-block rounded-pill bg-cyan-300 px-6 py-3.5 text-body-s font-semibold text-midnight transition-colors hover:bg-cyan-200">Start finding your old accounts</Link></p>
          <div className="mt-8 border border-night-border bg-night p-5 [&>p]:mt-0">
          <p className="mt-4 text-body-m leading-relaxed text-slate-300"><strong className="font-semibold text-white">If you export your saved passwords,</strong> that file contains your real passwords in plain text. Don't email it or leave it on a shared computer. Delete it, and empty your trash, as soon as you're finished.</p>
          </div>
          <h2 className="mt-14 text-2xl font-semibold text-white">Common questions</h2>
          <h3 className="mt-8 text-lg font-semibold text-white">Can I find every account I've ever made?</h3>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">Probably not. Some sites have closed, and some old emails are gone. Using several of these methods together gives you the best chance.</p>
          <h3 className="mt-8 text-lg font-semibold text-white">How do I find accounts if I lost my old email?</h3>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">Start with saved passwords on your old devices, then search for your old usernames. Also try your email provider's account recovery page, since getting that inbox back can uncover many other accounts.</p>
          <h3 className="mt-8 text-lg font-semibold text-white">Is there one free tool that finds all my old accounts?</h3>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">No single tool finds everything. Be careful with any site that says it can, especially if it asks for your password.</p>
          <h3 className="mt-8 text-lg font-semibold text-white">Should I delete old accounts I don't use?</h3>
          <p className="mt-4 text-body-m leading-relaxed text-slate-300">Usually, yes. An old account can still hold personal details, and those could leak if the site is hacked. Save anything you want to keep first.</p>
        </article>
      </main>
      <Footer />
    </div>
  )
}
