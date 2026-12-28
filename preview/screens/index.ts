import type { Component } from 'vue'
import CharacterPage from './CharacterPage.vue'
import CockpitPage from './CockpitPage.vue'
import EquipmentPage from './EquipmentPage.vue'
import GroundPage from './GroundPage.vue'
import LocationPage from './LocationPage.vue'
import MarketPage from './MarketPage.vue'
import MessagesPage from './MessagesPage.vue'
import NpcsPage from './NpcsPage.vue'
import PartyPage from './PartyPage.vue'
import ProductionPage from './ProductionPage.vue'
import ShipsPage from './ShipsPage.vue'
import VendorsPage from './VendorsPage.vue'
import WeaponsPage from './WeaponsPage.vue'

/** The fictional pages by the name of their destination. */
export const fixtureScreens: Readonly<Record<string, Component>> = {
  Equipment: EquipmentPage,
  'Room Travel': LocationPage,
  'Ground Travel': GroundPage,
  Scanner: GroundPage,
  Ships: ShipsPage,
  Vehicles: ShipsPage,
  Droids: ShipsPage,
  NPCs: ShipsPage,
  Creatures: ShipsPage,
  Stations: ShipsPage,
  Facilities: ShipsPage,
  Cities: ShipsPage,
  Planets: ShipsPage,
  'Raw Materials': ShipsPage,
  Cockpit: CockpitPage,
  'Travel Planner': CockpitPage,
  Character: CharacterPage,
  Party: PartyPage,
  'NPC Control': NpcsPage,
  Messages: MessagesPage,
  Events: MessagesPage,
  Market: MarketPage,
  Vendors: VendorsPage,
  Production: ProductionPage,
  'Weapons Targeting': WeaponsPage,
  'Weapons Overview': WeaponsPage,
}
