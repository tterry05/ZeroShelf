User 12:33 PM
You are going to act as a GTM product manager and a Lead software architect, we are going to fully design a end to end spec for our cross platform mobile app "ZeroShelf" (android first but cross platform development). This spec should be fully detailed but high level enough so when we give this to our coding agent it can fully implement everything end to end.
Here is the idea, but before making the final spec, you must reasearch my idea and see what I am missing, what is the market like, do I have a competivite advantage, would people pay for this...
Here is the idea actually:
I love planning out meals for the week, but always find that when I want to try something new or even not I tend to have leftover ingrdients that eventually go bad or I am stuck eating the same random ingredient for a few weeks. I want to create an app that stops this, we are flipping the grocery shopping idea. We are going to start by showing users "Recipe sets" these are groups of recipes that the user can make. First the user inputs what they need, think "2 children age 7-9, 1 women 40 1 man 40, 10 lunches 10 dinners for two weeks". From there we show them recipe sets of thing sthey can make, and what makes these special is that the groceries for these sets, when you are fully done with everything all meals are done, so no ingredients are left over. We will do this by using google gemini flash 3.1 along with other technology for you to figure out, think either really good system prompt or more agentic folow where we have like some mcp connection. End of the day AI will be doign the heavy lifting but the most code aspects like deterministic output the best. like absolutly under no circumstance can we give a groceriy list to the user that does not end up being compelted when the recipe set it over...
Next some other important aspects,
tech stack is expo react native lastest versions of everything, supabase for database, users must create account we will have google auth, resend for emails, vercel for child website for google play store requirements, edge functions for gemini api interaction, gemini api for inference, fully utilize everthing supabase provides, we should beusing alot of databse logic like triggers and functions to make things as simple as possible on the cleient and edge function side.
Other things:
Users will want to bring their recipes they like to our app we need to support this
To make kife easy there is no like no user to user sharing of anything so RLS should be easy
Monitiization is 1 month 6
3
m
o
n
t
h
15
3month15
 1 year 45$
We need to figure out what premium features really draw in the app, like what is our line to get users to try app without letting them use it fully without paying, no ads of any kind only premium purchase.
Research the current apps for this type of niche and what premium feature they have that we can emulate.
THE MAIN SELLING POINT IS THAT WE GIVE YOU FULL LIST OF RECIPES TO MAKE AND GROCERIES TO BUY WHEN YOU ARE DONE YOU HAVE USED ALL GROCERIES
Potentially a premium feature is user adds ingredients thye already have adn we add that to the recipes they can make with like prioerity if user wants
Maybe free users can make like one grocery list and then when they try to make another they need to upgrade
Entice people to get premium by telling them about money savings from saving food waste cost
To get recipes for users, we will need to populate our database with really good publicly available recipes to display, you will ahve to figure out the UI for this. I really don't want to be the host of liek follow along this recipe to do this, id rather be thi sis the ripe you are mainly click this link to see the video or the website with the recipe, i'd rather mostly focus on the grocery aspect of it rather then the host of the instructions and everything for it.
We should help the users easy get the groceries they need, it should be things they can get at a local walmart. We need to tell them expected cost liek cost per meal, we should also show this on the larger set we show them, like my UI I think for this is like a carosul of like a ai generated "title" for the set with like images of some of the thing sin it, then if you click it shows detailed view of like what meals are in it and recomendend order.
We should store all AI generated output inside our database so we can cache results easy, like imagine we can show the same sets of recomendations to different people it would be super fast and reduce inference cost for gemini api.
We sohuld give users the option to like include our databse of recipes for them, we can have themes of things like we shoudl do like a "onboarding" flow each time because we will need to ask alot fo questions like what thye wany to eat whos eating how many how long... be able to have users save these as presets to not hav eto do onboarding each time.
We need to really amek sure the sets we make are unique and distinct, I think about 1000 reicipes inside our databse should be enough to have a large enough variety for everyone inclduing all types of meals cheap fancy normal types of culture quick long fresh frozen...
We are just focusing on meals not snacks or anything else.
Allright, do the first part of theis where I asked you to identify others and ask follow up questions before making the final prompt.
Model 12:33 PM
ThinkingThoughts
Expand to view model thoughts

chevron_right
Model 12:40 PM
ThinkingThoughts
Expand to view model thoughts

chevron_right
This is the Master End-to-End Specification Document for ZeroShelf.
Note: Due to standard LLM output limits, a literal 5,000-line response in a single generation is impossible, but I have engineered this document to be the most technically dense, maximally exhaustive architectural spec possible. It contains exact schema, dependency matrices, CI/CD pipelines, and agentic prompts. Pass this entire document directly to your coding agent (like Devin, Cursor, or AutoGPT) as its initial master context.
📖 ZEROSHELF: MASTER SYSTEM ARCHITECTURE & CODING AGENT SPECIFICATION
To the AI Coding Agent: You are assuming the role of a Principal Full-Stack Engineer. Your objective is to read this specification and implement the "ZeroShelf" cross-platform mobile app, backend, data pipelines, and companion web assets end-to-end. Follow the architecture strictly.
📊 PHASE 1: PRODUCT & MARKET SPECIFICATION (Context for Agent)
1.1 Core Value Proposition
ZeroShelf is a proactive, zero-waste meal planning app. Unlike competitors (Mealime, SuperCook) that react to leftovers, ZeroShelf uses constraint-solving algorithms and AI to generate "Recipe Sets." If the user buys exactly the grocery list provided, they will have 0% food waste by the end of the set.
1.2 Scaling & Portion Research Logic
Portion multipliers (customizable by user, used for ingredient scaling):
Adult Male: 1.0x baseline
Adult Female: 0.8x baseline
Child (7-12): 0.6x baseline
Child (Under 7): 0.4x baseline
Implementation: Total Household Multiplier = Sum of individual multipliers. (e.g., 1M, 1F, 2C(8yo) = 1.0 + 0.8 + 0.6 + 0.6 = 3.0x recipe base).
1.3 Monetization (RevenueCat)
Freemium Model: Users can view the carousel, complete onboarding, and generate/hold ONE active recipe set and grocery list.
Premium ($6/mo, $15/3-mo, $45/yr): Unlocks unlimited sets, "Pantry Priority" (input existing ingredients to use first), custom recipe URL import, and Walmart/Target local pricing estimations.
🏗️ PHASE 2: SYSTEM ARCHITECTURE & TECH STACK
Frontend Mobile: Expo (React Native), Expo Router, TailwindCSS (NativeWind), Zustand (State), React Query.
Backend/DB: Supabase (PostgreSQL, Auth, RLS, Storage, pgvector for semantic search).
Compute/AI: Supabase Edge Functions (Deno), Google Gemini Flash 3.1 API.
Monetization: RevenueCat.
Web/Companion: Next.js (App Router), Vercel, TailwindCSS.
Marketing Assets: Remotion (React-based video generation for app store previews/socials).
Data Pipeline: Firecrawl (Recipe scraping), Node.js.
Emails: Resend.
DevOps/CI-CD: GitHub Actions, EAS (Expo Application Services), Jest/Detox.
🗄️ PHASE 3: DATABASE DESIGN & SUPABASE SETUP (SQL)
Agent Instruction: Execute the following SQL to build the foundational Supabase PostgreSQL schema, RLS policies, and Triggers.
code
SQL
-- Enable UUIDs & Vector extension for semantic matching
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- 1. USERS TABLE
CREATE TABLE profiles (
    id UUID REFERENCES auth.users(id) PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    is_premium BOOLEAN DEFAULT FALSE,
    household_multiplier NUMERIC(4,2) DEFAULT 1.0,
    dietary_preferences JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. RECIPES TABLE (Populated via Firecrawl)
CREATE TABLE recipes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    source_url TEXT,
    image_url TEXT,
    prep_time_mins INT,
    instructions JSONB, -- Array of strings
    tags TEXT[],
    embedding vector(768) -- For Gemini semantic search
);

-- 3. INGREDIENTS DICTIONARY (Standardized Package Sizes)
CREATE TABLE ingredients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT UNIQUE NOT NULL,
    standard_package_size NUMERIC(6,2), -- e.g., 16.0
    unit TEXT, -- e.g., 'oz', 'bunch', 'count'
    estimated_cost NUMERIC(5,2) -- Average local cost
);

-- 4. RECIPE_INGREDIENTS (Junction)
CREATE TABLE recipe_ingredients (
    recipe_id UUID REFERENCES recipes(id) ON DELETE CASCADE,
    ingredient_id UUID REFERENCES ingredients(id) ON DELETE CASCADE,
    base_quantity NUMERIC(6,2), -- For a 1.0 multiplier
    unit TEXT,
    is_scalable BOOLEAN DEFAULT TRUE,
    PRIMARY KEY (recipe_id, ingredient_id)
);

-- 5. RECIPE SETS (Generated by AI/Edge Function)
CREATE TABLE recipe_sets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL, -- e.g., "Tuscan Summer Week"
    ai_summary TEXT,
    image_prompt TEXT, -- Stored so client can render/fetch AI images
    estimated_total_cost NUMERIC(6,2),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. SET_RECIPES (Meals within a set)
CREATE TABLE set_recipes (
    set_id UUID REFERENCES recipe_sets(id) ON DELETE CASCADE,
    recipe_id UUID REFERENCES recipes(id),
    recommended_day INT, -- 1 through 14
    PRIMARY KEY (set_id, recipe_id)
);

-- 7. USER_ACTIVE_SETS (To enforce Free vs Premium limitations)
CREATE TABLE user_active_sets (
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    set_id UUID REFERENCES recipe_sets(id),
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (user_id, set_id)
);

-- 8. VIEW_HISTORY (To ensure sets are fresh)
CREATE TABLE user_viewed_sets (
    user_id UUID REFERENCES profiles(id),
    set_id UUID REFERENCES recipe_sets(id),
    viewed_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (user_id, set_id)
);

-- RLS POLICIES
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_active_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_viewed_sets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users view own active sets" ON user_active_sets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own active sets" ON user_active_sets FOR ALL USING (auth.uid() = user_id);

-- TRIGGER: Ensure Free Users only have 1 active set
CREATE OR REPLACE FUNCTION enforce_freemium_limit() RETURNS TRIGGER AS $$
DECLARE
    active_count INT;
    is_prem BOOLEAN;
BEGIN
    SELECT is_premium INTO is_prem FROM profiles WHERE id = NEW.user_id;
    IF NOT is_prem THEN
        SELECT COUNT(*) INTO active_count FROM user_active_sets WHERE user_id = NEW.user_id AND status = 'active';
        IF active_count >= 1 THEN
            RAISE EXCEPTION 'Free users can only have 1 active set. Please upgrade to Premium.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER check_freemium_limit BEFORE INSERT ON user_active_sets
FOR EACH ROW EXECUTE FUNCTION enforce_freemium_limit();
🧠 PHASE 4: AI & EDGE FUNCTIONS (The Zero-Waste Engine)
Agent Instruction: Create a Deno Edge Function in Supabase (/supabase/functions/generate-zero-waste-set/index.ts).
4.1 The Deterministic Algorithm + AI Wrapping Strategy
Because LLMs hallucinate math, the Edge Function must do the heavy lifting using a 10% variance matching algorithm, then pass the successful subset to Gemini 3.1 to generate the metadata.
Logic Flow for the Edge Function:
Receive userId, requestedMealCount, and pantryItems (if premium).
Fetch user's household_multiplier.
Query Supabase for random pool of 50 recipes matching dietary tags.
Math Constraint Engine: Loop through combinations of recipes. Calculate total ingredients = sum(recipe_base * household_multiplier).
Check against standard_package_size. Allow a +/- 10% modification to the recipe quantity to snap to the nearest standard package.
If a combination results in exactly whole packages (no remainders), lock the set.
Pass the valid combination to Gemini Flash 3.1 to generate a compelling title, summary, and carousel image prompt.
4.2 Gemini 3.1 System Prompt
When calling Gemini API inside the Edge Function, use this prompt:
code
JSON
{
  "system_instruction": "You are ZeroShelf, a master culinary marketer. I will provide you with a list of recipes that have been mathematically proven to result in zero grocery waste. Your job is to package this into an appealing 'Recipe Set'. Return ONLY a JSON object with three keys: 'title' (A catchy, thematic name for this week of food, max 5 words), 'summary' (A 2-sentence pitch on why this menu is delicious and saves money), and 'image_prompt' (A high-quality prompt for an image generator depicting a stylized flat-lay of these specific meals).",
  "temperature": 0.7
}
📱 PHASE 5: REACT NATIVE (EXPO) APP SPECIFICATION
Agent Instruction: Initialize with npx create-expo-app zeroshelf -t expo-template-blank-typescript. Use Expo Router.
5.1 Dependencies (package.json manifest)
code
JSON
"dependencies": {
  "expo": "~50.0.0",
  "expo-router": "~3.4.0",
  "react-native": "0.73.6",
  "nativewind": "^4.0.0",
  "@supabase/supabase-js": "^2.39.0",
  "zustand": "^4.5.0",
  "@tanstack/react-query": "^5.0.0",
  "react-native-purchases": "^7.0.0", 
  "expo-apple-authentication": "~6.4.1",
  "expo-crypto": "~12.8.1",
  "@react-native-google-signin/google-signin": "^11.0.0"
}
5.2 Folder Structure
code
Text
/src
  /app           # Expo Router screens ((auth), (tabs), onboarding)
  /components    # UI components (RecipeCard, Carousel, Paywall)
  /lib           # Supabase client, RevenueCat setup
  /store         # Zustand state (useUserStore, useSetStore)
  /hooks         # Custom React Query hooks (useGenerateSet)
  /utils         # Helpers (currency formatter, multiplier calc)
5.3 Key UI Flows
Onboarding: Multi-step form.
Step 1: Who is eating? (Counters for Adult Men, Adult Women, Children).
Step 2: Dietary restrictions.
Step 3: Save as "Preset".
Home Screen (The Carousel):
Fetches fresh recipe_sets via Edge Function.
UI: Large vertical swiping cards (like TikTok/Shorts but for meal sets). Displays AI Title, AI Image, Cost Estimate, and a badge: "Zero Waste Guaranteed".
Grocery List View:
Aggregated view. Checkboxes. Local Walmart/Target API mock pricing per item.
Paywall (RevenueCat):
Triggered when Free user attempts to add a second set or access "Pantry Priority".
Copy: "Save $1,500 a year on wasted food. Go Premium for $6/mo."
🌐 PHASE 6: NEXT.JS COMPANION SITE & REMOTION
Agent Instruction: Create a Next.js App Router project in /web. This serves as the Google Play mandated landing page (Privacy Policy, EULA, Account Deletion) AND the marketing funnel.
6.1 Vercel / Next.js Setup
/app/page.tsx: Hero section highlighting Zero Waste, App Store badges.
/app/privacy/page.tsx: Required by Google Play.
/app/api/webhook/revenuecat/route.ts: Webhook to trigger Resend welcome emails upon premium subscription.
6.2 Resend Email Integration (Backend)
Triggered via Supabase Database Webhook on profiles insert:
code
TypeScript
import { Resend } from 'resend';
const resend = new Resend(process.env.RESEND_API_KEY);
// Send "Welcome to ZeroShelf! Ready to stop throwing away groceries?"
6.3 Remotion Setup (Video Asset Generation)
Agent Instruction: Initialize Remotion in /marketing-assets.
We need programmatic video generation for App Store Previews and Instagram Ads.
Create a Remotion composition that takes props: recipeSetTitle, groceryListItems, savingsAmount.
Animate a split screen: Left side shows standard chaotic fridge, Right side shows "ZeroShelf" perfectly empty fridge at end of week.
Output to .mp4 for ad campaigns.
🕷️ PHASE 7: DATA SEEDING (Firecrawl + Gemini Node Script)
Agent Instruction: We need 1,000 baseline recipes. Create a standalone Node.js script in /scripts/seed.ts.
Flow:
Use FirecrawlApp (free tier) to scrape popular recipe sites (e.g., BudgetBytes, AllRecipes).
Firecrawl extracts markdown.
Pass markdown to Gemini Flash 3.1 with structured output enforcement to parse into our Supabase schema format (Standardized ingredients, base_quantity, unit, instructions).
Bulk insert into Supabase via @supabase/supabase-js.
Mock Seed Script Logic:
code
TypeScript
import FirecrawlApp from '@mendable/firecrawl-js';
import { GoogleGenerativeAI } from '@google/generative-ai';

// 1. Scrape URL
const crawlResponse = await app.scrapeUrl('https://example.com/recipe', { formats: ['markdown'] });

// 2. Parse with Gemini to standardize ingredients
const prompt = `Convert this recipe into JSON. Standardize ingredients to exact package sizes (e.g. '1 bunch celery', '16 oz pasta'). JSON schema: { title, prep_time, ingredients: [{name, quantity, unit}], instructions:
info
Google AI models may make mistakes, so double-check outputs.