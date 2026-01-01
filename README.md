## SweetSprout AI Receptionist

Sprinkles is a conversational bakery concierge that guides guests through placing custom cake and pastry orders. The agent collects every production-ready detail, keeps a live summary card in sync, and accepts updates mid-conversation so nothing falls through the cracks.

### Key Capabilities
- Guided intake workflow covering occasion, servings, design notes, dietary requests, pickup logistics, and contact info
- Real-time order snapshot with completion progress and remaining-field checklist
- Smart suggestion chips that adapt to the current question
- Natural language updates (`“change flavor to pistachio”`, `“start over”`) and confirmation handling
- Delightful bakery-inspired UI optimized for web and tablet kiosks

### Local Development
```bash
npm install
npm run dev
```
Visit `http://localhost:3000` to chat with Sprinkles.

### Conversation Tips
- Say **“start over”** to reset the flow.
- Use **“update pickup time to 3pm”** (or similar) to edit a single detail.
- Confirm the order when the summary looks right, or tell Sprinkles what needs to change.

### Available Scripts
- `npm run dev` – Start the Next.js dev server
- `npm run build` – Production build
- `npm run start` – Run production bundle locally
- `npm run lint` – Lint with ESLint

### Tech Stack
Built with Next.js App Router, TypeScript, and Tailwind CSS. Designed to deploy seamlessly to Vercel.
