# Coincide

**People go to events to meet someone and go home having talked to almost nobody. Coincide tells each attendee who they have something in common with, helps them find that person in the room, and makes sure what they agree on doesn't fade away.**

> "You talk to someone for a while and then it gets lost."
> An example of what people told the Nova networking survey

Prototype built at the **Claude Community × Nova Hackathon — Reinventing Networking in the AI Era** (Madrid, December 11–13, 2026).

## Team: AGI by Sunday

- Jaime González Casero (team lead)
- Sergio González
- Ernesto Contreras Alarcón
- Enrique Cortina

## The problem

Networking fails at three moments, and Nova's data shows it:

- **Before:** you don't know who's going or whether you'll fit in. One person asks for "another newcomer like me, so I don't have to go alone".
- **During:** it's hard to walk up to someone. 63 of 200 feel uncomfortable networking, and another sums it up as "a parade of business cards".
- **After:** the contact goes cold. Of 121 relationships that started at an event or an industry community, 85 haven't spoken in more than six months.

<sub>Source: Nova's data kit for the hackathon. The answers are simulated from real career paths, so they point in a direction but don't prove anything.</sub>

## What Coincide does

**Before the event**, when you register, you chat with Claude for a couple of minutes: where you've lived, what you like, what you want help with and what you can help others with. You review what it understood, remove whatever you want, and see who you have in common with and why: "You overlapped at Singularu", "Can help you with data analytics".

**During**, you ping whoever you want to meet. If they accept, you tell each other where you are and meet up. If they'd rather not, you never find out. When you're done, you both confirm you've talked with a four-digit code. What counts is the conversation, not the match.

**After**, you tell Claude what you talked about. It notes what you agreed on, who does it and by when, and reminds you both.

We never show anyone's job title. We want the conversation to start with what you have in common, not with who's more important.

| Who you have in common with | Someone is looking for you | What you agreed on |
|---|---|---|
| ![List of attendees sorted by what you have in common with each one](docs/sala.jpg) | ![Full-screen ping: Clara is looking for you](docs/te-buscan.jpg) | ![Profile with points, code and reminders](docs/perfil.jpg) |

## Why now, with AI

AI is flooding inboxes: in the survey, 91 of 200 often receive messages that look written by a machine. Coincide uses it for the opposite, so that two people talk face to face.

A form won't find out that you did an Erasmus in Bologna or that you go climbing on Sundays. A chat will. Claude listens, asks about what's missing and turns what you share into reasons to say hello to someone. It also suggests how to start and, afterwards, organizes what you agreed on.

## Who pays

**The event organizer.** It's free for attendees: half of the respondents (100 of 200) wouldn't pay for a tool like this. The organizer gets:

- **Proof that their event works:** how many people met someone, in how many meetings it was useful to both, and a summary ready for sponsors.
- **A room that moves on its own:** the map of groups and how many people still haven't talked to anyone.
- **Potential attendees to invite:** profiles that fit their event, picked by sector and by the events they've been to.

It runs inside the event page, so nobody has to download another app.

![Organizer dashboard, with results and the room map](docs/organizador.jpg)

The app runs in English by default and can be switched to Spanish.

## Getting started

You need Node 20.19 or 22.12 or later.

```bash
npm install
npm run dev
```

Open http://localhost:5173. The demo data is already loaded and no key is needed.

For Claude to run the chats, copy `.env.example` to `.env` and add your `ANTHROPIC_API_KEY`. Without a key, the app uses simple rules.

## See it in three minutes

1. **[Luma](http://localhost:5173/#/luma)**, as Pablo. Register, review what Coincide knows about you and see who you have in common with.
2. **[Scenarios](http://localhost:5173/#/demo)**. Each one sets the demo up at a moment of the event: before registering, in the room or the day after. "Meet up with two phones" uses two browsers: one is Sergio and the other, Clara.
3. **[Organizer dashboard](http://localhost:5173/#/luma/organizador)**. The room map, who still hasn't met anyone and what comes after.

To start from scratch, press "Reset demo" on the Luma page.

## Where Claude is in the code

| Moment | What it does | Code |
|---|---|---|
| Creating and editing the profile | Runs the chat and turns it into data | `server/onboard.ts` |
| Registration | Extracts data from the form and from LinkedIn and GitHub (simulated) | `server/registration.ts` |
| "Who do I want to meet?" | Searches the room and explains each suggestion | `server/ask.ts` |
| Before saying hello | Suggests an icebreaker | `server/claude.ts` |
| After talking | Writes the note, the next steps and the first message | `server/debrief.ts` |
| Organizer | Picks candidates from the event description and adjusts them by chat | `server/scout.ts` |

Answers come back with a fixed schema (structured outputs with Zod). Claude doesn't decide the matches: they come from rules in `src/lib/match.ts`, so the reason can always be explained.

## Privacy

- Job titles are never shown, neither on screen nor in the API.
- Nobody sees anything about you until you review and accept it. Every item can be hidden or deleted.
- Before registering there are only counts, and no topic with fewer than three people.
- The organizer doesn't see who talked to whom, or the notes.
- The recommended profiles to invite are made up. With real people, only those who agreed to receive invitations would appear; that permission isn't built yet.

## Branches

- **`main`**: the version we submit. It brings together the work of the whole team.
- **`demo-guiada`**: the guided demo we use on stage, at [`#/guia`](http://localhost:5173/#/guia). One click per step, on one phone, with two phones for the meeting and the organizer on desktop. Claude's replies, the microphone and the other person are scripted so the demo doesn't depend on the network; the rest is the real app. Use the arrow keys to move, `1`–`8` to jump to a step and `R` to replay it.

The earlier working branches of each team member were folded into `main` and removed. They're kept as tags `archivo/<branch>` (`sergio`, `jaime`, `ernesto2604`, `ecbc-zonas`, `ecbc-foco`, `ecbc-backup-pre-sync`), and the ideas we discarded as `backup/jaime-*`.

## What's real and what's demo

- **Real:** the match calculation, the chats with Claude, the searches, the codes, the messages and the reminders.
- **Demo:** the Luma, Eventbrite and Meetup pages are mockups with no connection to those platforms. The attendees come from Nova's data kit, with some made-up data. Demo attendees reply on their own, and about 30 meetings in the dashboard are simulated. Both are flagged on screen.
- **Missing for real-world use:** sign-in, because the API doesn't check who's asking yet; a database instead of a JSON file; and phone notifications.

## Under the hood

React 19 and Vite, Express 5, strict TypeScript, Zod and the Anthropic SDK.

```
src/hosts/        Luma, Eventbrite and Meetup pages, chat sign-up and organizer dashboard
src/screens/      Coincide itself: room, profile, search, notes and messages
src/components/   Shared pieces
src/lib/          Matching, types and languages
server/           API, Claude calls and demo data
brand/            Brand and logos
```

Each platform renders the same response its own way, `GET /api/events/:code/matches/:id`. To add another, all you need is an entry in `src/hosts/hosts.ts`, its page and its route.

```bash
npm run typecheck
npm test
npm run build
```

If you're going to touch the code, start with [AGENTS.md](AGENTS.md).
