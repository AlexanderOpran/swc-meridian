# Screens, journeys and build order

This map groups the game's screens by the question a player brings to them. It follows the public [rules](https://www.swcombine.com/rules/) and [guide](https://guide.swcombine.com/wiki/The_Interface), not the arrangement of the old menus. [How players move through the game](game-map.md) describes the decisions that cross screens.

Items, Equipment, Ships, Character, Room Travel, Ground Travel, Scanner, Weapons Targeting, Weapons Overview, Cockpit, Travel Planner, Party, Messages, Personal Events and the first page of the Market were read in a player's own tab on 28 December 2026, and their screens follow what was found there. **Production** is still designed from public documentation and stays in development builds. Nothing here adds a gauge, field or rule that the pages don't have. [What was seen and what was not](verification.md)

## Three facts decide almost everything

The rules gate nearly every action on the same three facts. Each screen answers them before it offers an action.

1. **Is it here?** Equipping, boarding, healing, repairing, loading and taking someone along need the same room or the same place. "Here" comes before every other sort order, and a blocked action says where the thing is.
2. **Does it fit, and may I?** A move fails when weight or volume runs out, a door is locked, or an access list says no. The game reports that after the attempt. Meridian shows the limit next to the choice when the page already states it.
3. **When is it done?** Travel, repair, production, unconsciousness and fire delay run in real hours. A duration appears with the moment it ends, in game time and as "in 3 h 12 min".

## The map

| Region        | Screens                                                                              | The player asks                                        | One step away                            |
| ------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------ | ---------------------------------------- |
| **Here**      | Location (Room Travel, Ground Travel), Equipment, Party                              | Where am I, what is around me, who and what is with me | Each other, the cockpit, Items           |
| **Under way** | Cockpit, Travel Planner                                                              | Where is this craft going and what needs me next       | Location, Ships, Events                  |
| **Holdings**  | Items, Ships, Vehicles, Stations, Facilities, NPCs, Droids, Creatures, Raw Materials | Where is it, is it fit for use, who holds it           | Equipment, Cockpit, Location, Production |
| **Self**      | Character                                                                            | How am I, what can I spend                             | Equipment, Party                         |
| **Word**      | Messages, Personal, Faction, Inventory, Combat and Room events                       | What happened while I was away                         | The place, person or thing it is about   |
| **Trade**     | Market, Vendors                                                                      | What does it really cost and where do I collect it     | Location, Travel Planner, Holdings       |
| **Works**     | Production, Construction                                                             | What runs, until when, what blocks it                  | Raw Materials, NPCs, Facilities          |
| **Contact**   | Scanner, Combat                                                                      | What is out there and what happens if I fire           | Party, Equipment, Combat events          |
| **Faction**   | Members, privileges, finances                                                        | What may I do, what is at risk                         | Holdings with faction scope, Messages    |

Room Travel and Ground Travel share one place in the menu. The game offers one of the two at a time, depending on where the player stands, and a player thinks "how do I get out of here" in both. Equipment and Party belong beside it: both change what a step through the next door carries along.

The nine holdings share one question, so they share one ledger with columns that differ by type. Items keep their own screen, because gear is carried, sorted by place and compared.

Messages and events share one reading surface. Both answer "what happened", and most events point to a place or a thing on another screen.

### The order of the menu

The regions above describe the player's questions. The rail, the activity menu and Navigate need an order that a hand can learn, so they go from near to far:

| Group                  | Destinations                                                                         | Why here                                                   |
| ---------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| **You**                | Character, Equipment, Party                                                          | The player, what is on them, who is beside them            |
| **Personal inventory** | Items, Ships, Vehicles, Droids, NPCs, Creatures, Stations, Facilities, Raw Materials | What they own. First what is handled daily, buildings last |
| **Travel**             | Room Travel or Ground Travel, Scanner, Cockpit, Travel Planner                       | From one room to the next star                             |
| **Business**           | Credits, Market, Production, Faction                                                 | What earns and costs                                       |
| **Community**          | Messages, Events, Reports, Members, Chat, Community, Rules                           | Other people, and the rules last                           |

The rail holds the first two groups up to Droids, then Room Travel or Ground Travel and the Cockpit when the game offers it, then the current page if it is none of these. Alt with a number opens the first nine, so the order on the screen is also the order on the keyboard. The game's own menu, which Meridian shows behind Menu, is laid out in this order too. Its links and their markup stay as the game sent them, and a category with nothing in it is dimmed.

## What each screen puts first

### Room Travel

The game draws a small map of the deck and lists the rooms with a use in a menu. Both answer "how do I get out of here", so the plan leads and keeps every room where the game's map has it. A new deck shows which rooms are next door, where the doors are and which way leads to the room under the pointer. The list beside it names the rooms worth going to with the number of doorways in between. The compass repeats the four neighbors for the keyboard. People come after rooms: first who is in this room, then who else is aboard. Someone's standing can be changed on the spot, because it decides whether they are a threat.

### Ground Travel and Scanner

Both pages have the same map and a different half beside it. Ground Travel has the form for a walk and says nothing about who stands on the map, so the pictures get words and a list of their own: whose side, what, how far. The scanner has everyone by name, with health and an Attack key, and no form. The page folds each group away. Here all of them are open, enemies first, because that is why a player scans.

A fight comes before both. It names the squares that fire at each other and leads to Weapons Targeting in one press. The small menu that the game opens on a square stays on the original page, because its Travel entry walks at once.

### Weapons Targeting and Weapons Overview

The first page asks "whom, and from how far". The game lists targets in a table with the range as one number among others. Here range has a line of its own, and every target stands on it. Whoever is locked stays in a bar at the lower edge, because an attack also reaches those that a search has put out of view.

The second page asks "can my squad fire, and with what". Whoever is ready comes before the figures. A table of numbers doesn't say whether 11 is a lot, so each figure carries marks that compare it with the squad's best. No hit chance is worked out: the page doesn't give one.

### Equipment

Fifteen places around the body, as the game counts them, then the gear. The question is "what goes here, and can I still carry it". Gear is pressed first and a place second, because the game works that way: what is in hand lights the places that accept it. The tray keeps the piece in view with the load after the move. A locked place says why. Renaming, large pictures and dragging stay on the original page.

### Party

Seats, because a slot is a seat in the next craft. A member that needs two slots fills two. Free slots stay visible as empty seats, so "who else fits" is answered before anyone asks. Below stand the people at the same location, and pointing at one lights the seats they would take. Orders for several people share one bar that names who an order reaches and who it misses, in the words of the game's own list. Nothing is chosen in advance. The game's filters stay on the original page, because one search covers name, job, race and owner. Rejected: a roster table with a slot meter, which counts seats without showing them.

### Cockpit and travel

One line for now: "Reaching surface of Aster Vale, in 41 minutes". Then the way there as a line of places, from the sector to the destination. Condition, cargo and weapons follow, because they decide whether the journey can go on. The planner keeps the voyage on top and puts the map beside the form. A press on a map square fills two fields in the game, which would be two actions, so a square stays on the original page and the numbers at the edge fill one field each. The map of the ground is the exception. There the game's own square menu has Plot Destination, which fills both fields at once, so one press on Meridian's map does the same. Nothing is sent before Set Destination.

### Ships and the other holdings

A player with one ship asks "how is she and where". A player with twenty asks "which one". So up to three ships get a card each and more of them a ledger, where places are quays and each ship is moored to one. The columns read condition, position, pilot, commander, course. Each fault has a line of its own, and none is cut. Four views change the columns and never the rows: Overview, Condition, Location, Crew. Owner, commander and pilot are three different people. A damaged ship and a ship without a pilot can be picked out in one step. The other nine lists of the inventory use the same cards and ledger. Each keeps its own words: droids have a commander, stations a manager and an operator, creatures and NPCs health instead of a hull, raw materials a quantity. A column that would be empty for a kind is left out.

### Character

A fixed matrix of the five skill groups, so each skill keeps its place for good. The study weighed a point before it was spent. The real page spends nothing: it links to a page of its own for that, so the screen names the free points and leads there. Health is a meter and experience is progress toward the next level. Nothing is computed that the page doesn't show. Resetting the skills and dropping the character can't be undone. They stay on the original page, where the game puts its own words around them. Rejected: a permanent side panel, which squeezes the matrix.

### NPC Control

The question is "who wears what, and what is still free". The game shows a small grid of pictures for each NPC. Here each one stands as the figure from Equipment in the gear they wear, with the pieces and the free places beside it, then the load. Pointing at a piece lights it on the body. Nothing is equipped here, because the page itself only leads to Manage items.

### Messages and events

A letter opens beside its list, and the list keeps its place. Players decorate their letters for the game's dark page, so the reader shows the words in one calm type and leads to the decorated original. A link in a letter names the site it goes to. Events start with one line, "3 new since Day 32, 9:46", which the page's own links reveal. The days follow, and what happened comes before what it earned. Tabs carry the number of new entries. Rejected: messages that open inside the list and push the other rows away.

### Market

The front page of the market lists types of goods, not offers. It answers "is there any, and how much". So each kind of goods is a key with its total, and each type a card with its count that leads to the game's list of offers. The study drew single offers with their full price and their distance. No such page has been seen yet, so offers, prices and bids stay original. Search and the filter by kind use only what the page holds.

### Production

The running project stands on a slipway and fills with its progress, with the moment it ends beside it. The projects behind it wait in the page's own order. Each material is a glass that every project draws from in turn, so the one where it runs out is marked before the line halts. A material that the page doesn't list is drawn as unknown, not as empty. A stopped project says why, in the page's own words.

### Scanner and combat

A grid and a contact list with one shared selection. The scan has a time stamp, because it is a snapshot. Fire settings affect the whole squadron and one attack follows another only after 30 minutes, so both stand above the attack control.

### Faction

What this player may do comes first. Risks that can dissolve a faction come second. The member list and the ledger follow.

## Build order

Character, Equipment, Party, Ships, Room Travel, Cockpit with the Travel Planner, Market, and Messages with Events are built and fitted to the real pages. Ground Travel, the Scanner and the two weapons pages followed during a real fight, then NPC Control and Combat Events. The other nine lists of the inventory use the ledger of Ships. Only one of them has been read on a real page, and it was empty. Production is a study. Faction is designed here and not built. Its pages keep the game's own layout, with Meridian's margins, tables and colors.

1. **Equipment.** It closes the loop from "this rebreather needs a filter" to replacing it.
2. **Location.** Moved ahead of Ships and Character. Every other action depends on where the character is, and Equipment and Party both ask for it.
3. **Ships.** The largest holding with the most states. Its ledger later serves seven other types.
4. **Cockpit and travel.** Follows directly from Location and Ships. Players return to it after hours away.
5. **Character.** Rare but important decisions, mostly independent of the rest.
6. **Party.** Needs the "here" rules that Location settles.
7. **Messages and events.** Most valuable once the screens they point to exist.
8. **Other holdings, Market, Production, Scanner and combat, Faction.** In this order, by how often a player returns to them.

## How a screen is built

- The original page stays in the document with its links, forms and listeners. Meridian reads it into a small model and presents that model. A control in the new view presses the original control. It never builds a request.
- **Original page** is one press away on every screen and shows whatever Meridian did not understand.
- A page that doesn't match keeps the game's own layout.
- Each screen gets the layout that its question needs. The shell, tokens, icons, button states, status words and keyboard rules are shared.
- Each screen comes with a fictional page, three themes, keyboard and touch use, narrow layouts, reduced motion, tests and a paragraph in the design docs before the next one starts.

## Sources

Rules: [Movement](https://www.swcombine.com/rules/?Movement=), [Rooms](https://www.swcombine.com/rules/?Rooms=), [Locks and Keys](https://www.swcombine.com/rules/?Locks_and_Keys=), [Docking](https://www.swcombine.com/rules/?Docking=), [Crewlist](https://www.swcombine.com/rules/?Crewlist=), [Items](https://www.swcombine.com/rules/?Items=), [Storage](https://www.swcombine.com/rules/?Storage=), [Ships](https://www.swcombine.com/rules/?Ships=), [Repair](https://www.swcombine.com/rules/?Repair=), [Character Skills](https://www.swcombine.com/rules/?Character_Skills=), [Life and Death](https://www.swcombine.com/rules/?Life_and_Death=), [Parties](https://www.swcombine.com/rules/?Parties=), [Equipping NPCs](https://www.swcombine.com/rules/?Equipping_NPCs=), [Marketplace](https://www.swcombine.com/rules/?Marketplace=), [Production](https://www.swcombine.com/rules/?Production=), [Vision](https://www.swcombine.com/rules/?Vision=), [Ground Combat](https://www.swcombine.com/rules/?Ground_Combat=), [Privileges](https://www.swcombine.com/rules/?Privileges=), [Timeframe](https://www.swcombine.com/rules/?Timeframe=).

Guide: [The Interface](https://guide.swcombine.com/wiki/The_Interface), [Equipping Items](https://guide.swcombine.com/wiki/Equipping_Items), [Travel](https://guide.swcombine.com/wiki/Travel), [First Week](https://guide.swcombine.com/wiki/First_Week), [Party](https://guide.swcombine.com/wiki/Party), [Messages](https://guide.swcombine.com/wiki/Messages).

Interfaces that shaped a decision:

- [Cogmind, inventory management](https://www.gridsagegames.com/blog/2016/06/inventory-management-revisited/): start from the position and list what can replace it.
- [EVE Online, inventory](https://www.eveonline.com/news/view/improvements-to-the-inventory): a capacity meter that previews the chosen move, and a path of nested places.
- [EVE Online, overview](https://wiki.eveuniversity.org/Overview): rows keep their order while a player acts.
- [Citymapper GO](https://content.citymapper.com/news/597/go-your-personal-satnav): one relevant step at a time.
- [Linear, inbox](https://linear.app/docs/inbox): triage without leaving the list.
- [Battle Brothers](https://battlebrothersgame.com/?p=15526): an active group and a reserve.
- [Xbox Accessibility Guideline 112](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/112): every map has an equivalent list.
- WCAG 2.2: [no action needs a drag](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html), [reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html), [focus stays visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html).
- WAI-ARIA: [meter](https://www.w3.org/WAI/ARIA/apg/patterns/meter/) for a value in a known range, [grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/) for rows that hold controls.
