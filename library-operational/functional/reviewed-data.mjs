/* Read-only reviewed SRD projection; not an import contract. */
const raw = {
  "format": "srd-functional-reviewed/0.1",
  "sourceSha256": "8974902d109d6e63672d7c490bde9ccf052410503d9cfa768237154fbc5e3d87",
  "attribution": "This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.",
  "priorityZipSha256": "ab732d4a5cf3042d5d74a05870cf9c90a216860bc934d289660d90fd07dc24bf",
  "categoryZipSha256": "85f2cd13ffd41bb0c3f6d1cd4257a2bd466870cb562975fb6d2d56de9469fc64",
  "importAllowed": false,
  "homologated": false,
  "classes": [
    {
      "title": "Barbarian",
      "primary": "Strength",
      "hitDie": 12,
      "saves": [
        "Strength",
        "Constitution"
      ],
      "subclass": "Path of the Berserker"
    },
    {
      "title": "Bard",
      "primary": "Charisma",
      "hitDie": 8,
      "saves": [
        "Dexterity",
        "Charisma"
      ],
      "subclass": "College of Lore"
    },
    {
      "title": "Cleric",
      "primary": "Wisdom",
      "hitDie": 8,
      "saves": [
        "Wisdom",
        "Charisma"
      ],
      "subclass": "Life Domain"
    },
    {
      "title": "Druid",
      "primary": "Wisdom",
      "hitDie": 8,
      "saves": [
        "Intelligence",
        "Wisdom"
      ],
      "subclass": "Circle of the Land"
    },
    {
      "title": "Fighter",
      "primary": "Strength or Dexterity",
      "hitDie": 10,
      "saves": [
        "Strength",
        "Constitution"
      ],
      "subclass": "Champion"
    },
    {
      "title": "Monk",
      "primary": "Dexterity and Wisdom",
      "hitDie": 8,
      "saves": [
        "Strength",
        "Dexterity"
      ],
      "subclass": "Warrior of the Open Hand"
    },
    {
      "title": "Paladin",
      "primary": "Strength and Charisma",
      "hitDie": 10,
      "saves": [
        "Wisdom",
        "Charisma"
      ],
      "subclass": "Oath of Devotion"
    },
    {
      "title": "Ranger",
      "primary": "Dexterity and Wisdom",
      "hitDie": 10,
      "saves": [
        "Strength",
        "Dexterity"
      ],
      "subclass": "Hunter"
    },
    {
      "title": "Rogue",
      "primary": "Dexterity",
      "hitDie": 8,
      "saves": [
        "Dexterity",
        "Intelligence"
      ],
      "subclass": "Thief"
    },
    {
      "title": "Sorcerer",
      "primary": "Charisma",
      "hitDie": 6,
      "saves": [
        "Constitution",
        "Charisma"
      ],
      "subclass": "Draconic Sorcery"
    },
    {
      "title": "Warlock",
      "primary": "Charisma",
      "hitDie": 8,
      "saves": [
        "Wisdom",
        "Charisma"
      ],
      "subclass": "Fiend Patron"
    },
    {
      "title": "Wizard",
      "primary": "Intelligence",
      "hitDie": 6,
      "saves": [
        "Intelligence",
        "Wisdom"
      ],
      "subclass": "Evoker"
    }
  ],
  "species": [
    {
      "title": "Dragonborn",
      "sizes": [
        "Medium"
      ],
      "speed": 30
    },
    {
      "title": "Dwarf",
      "sizes": [
        "Medium"
      ],
      "speed": 30
    },
    {
      "title": "Elf",
      "sizes": [
        "Medium"
      ],
      "speed": 30
    },
    {
      "title": "Gnome",
      "sizes": [
        "Small"
      ],
      "speed": 30
    },
    {
      "title": "Goliath",
      "sizes": [
        "Medium"
      ],
      "speed": 35
    },
    {
      "title": "Halfling",
      "sizes": [
        "Small"
      ],
      "speed": 30
    },
    {
      "title": "Human",
      "sizes": [
        "Medium",
        "Small"
      ],
      "speed": 30
    },
    {
      "title": "Orc",
      "sizes": [
        "Medium"
      ],
      "speed": 30
    },
    {
      "title": "Tiefling",
      "sizes": [
        "Medium",
        "Small"
      ],
      "speed": 30
    }
  ],
  "backgrounds": [
    {
      "id": "p083-l0030",
      "title": "Acolyte",
      "eligible": [
        "Intelligence",
        "Wisdom",
        "Charisma"
      ],
      "feat": {
        "id": "p087-l0039",
        "title": "Magic Initiate",
        "option": "Cleric"
      },
      "skills": [
        "Insight",
        "Religion"
      ],
      "tool": {
        "mode": "fixed",
        "name": "Calligrapher's Supplies"
      },
      "equipmentA": [
        "Calligrapher's Supplies",
        "Book (prayers)",
        "Holy Symbol",
        "Parchment (10 sheets)",
        "Robe",
        "8 GP"
      ],
      "equipmentBGP": 50
    },
    {
      "id": "p083-l0038",
      "title": "Criminal",
      "eligible": [
        "Dexterity",
        "Constitution",
        "Intelligence"
      ],
      "feat": {
        "id": "p087-l0029",
        "title": "Alert",
        "option": null
      },
      "skills": [
        "Sleight of Hand",
        "Stealth"
      ],
      "tool": {
        "mode": "fixed",
        "name": "Thieves' Tools"
      },
      "equipmentA": [
        "2 Daggers",
        "Thieves' Tools",
        "Crowbar",
        "2 Pouches",
        "Traveler's Clothes",
        "16 GP"
      ],
      "equipmentBGP": 50
    },
    {
      "id": "p083-l0046",
      "title": "Sage",
      "eligible": [
        "Constitution",
        "Intelligence",
        "Wisdom"
      ],
      "feat": {
        "id": "p087-l0039",
        "title": "Magic Initiate",
        "option": "Wizard"
      },
      "skills": [
        "Arcana",
        "History"
      ],
      "tool": {
        "mode": "fixed",
        "name": "Calligrapher's Supplies"
      },
      "equipmentA": [
        "Quarterstaff",
        "Calligrapher's Supplies",
        "Book (history)",
        "Parchment (8 sheets)",
        "Robe",
        "8 GP"
      ],
      "equipmentBGP": 50
    },
    {
      "id": "p083-l0054",
      "title": "Soldier",
      "eligible": [
        "Strength",
        "Dexterity",
        "Constitution"
      ],
      "feat": {
        "id": "p087-l0060",
        "title": "Savage Attacker",
        "option": null
      },
      "skills": [
        "Athletics",
        "Intimidation"
      ],
      "tool": {
        "mode": "choose-one",
        "name": "Gaming Set"
      },
      "equipmentA": [
        "Spear",
        "Shortbow",
        "20 Arrows",
        "Gaming Set (same as above)",
        "Healer's Kit",
        "Quiver",
        "Traveler's Clothes",
        "14 GP"
      ],
      "equipmentBGP": 50
    }
  ],
  "backgroundRule": {
    "page": 83,
    "unit": "p083-l0010",
    "allowedIncreaseMultisets": [
      [
        0,
        1,
        2
      ],
      [
        1,
        1,
        1
      ]
    ],
    "cap": 20
  },
  "weapon": [
    {
      "title": "Club",
      "fields": {
        "group": "Simple Melee Weapons",
        "damage": "1d4 Bludgeoning",
        "properties": "Light",
        "mastery": "Slow",
        "weight": "2 lb.",
        "cost": "1 SP"
      }
    },
    {
      "title": "Dagger",
      "fields": {
        "group": "Simple Melee Weapons",
        "damage": "1d4 Piercing",
        "properties": "Finesse, Light, Thrown (Range 20/60)",
        "mastery": "Nick",
        "weight": "1 lb.",
        "cost": "2 GP"
      }
    },
    {
      "title": "Greatclub",
      "fields": {
        "group": "Simple Melee Weapons",
        "damage": "1d8 Bludgeoning",
        "properties": "Two-Handed",
        "mastery": "Push",
        "weight": "10 lb.",
        "cost": "2 SP"
      }
    },
    {
      "title": "Handaxe",
      "fields": {
        "group": "Simple Melee Weapons",
        "damage": "1d6 Slashing",
        "properties": "Light, Thrown (Range 20/60)",
        "mastery": "Vex",
        "weight": "2 lb.",
        "cost": "5 GP"
      }
    },
    {
      "title": "Javelin",
      "fields": {
        "group": "Simple Melee Weapons",
        "damage": "1d6 Piercing",
        "properties": "Thrown (Range 30/120)",
        "mastery": "Slow",
        "weight": "2 lb.",
        "cost": "5 SP"
      }
    },
    {
      "title": "Light Hammer",
      "fields": {
        "group": "Simple Melee Weapons",
        "damage": "1d4 Bludgeoning",
        "properties": "Light, Thrown (Range 20/60)",
        "mastery": "Nick",
        "weight": "2 lb.",
        "cost": "2 GP"
      }
    },
    {
      "title": "Mace",
      "fields": {
        "group": "Simple Melee Weapons",
        "damage": "1d6 Bludgeoning",
        "properties": "-",
        "mastery": "Sap",
        "weight": "4 lb.",
        "cost": "5 GP"
      }
    },
    {
      "title": "Quarterstaff",
      "fields": {
        "group": "Simple Melee Weapons",
        "damage": "1d6 Bludgeoning",
        "properties": "Versatile (1d8)",
        "mastery": "Topple",
        "weight": "4 lb.",
        "cost": "2 SP"
      }
    },
    {
      "title": "Sickle",
      "fields": {
        "group": "Simple Melee Weapons",
        "damage": "1d4 Slashing",
        "properties": "Light",
        "mastery": "Nick",
        "weight": "2 lb.",
        "cost": "1 GP"
      }
    },
    {
      "title": "Spear",
      "fields": {
        "group": "Simple Melee Weapons",
        "damage": "1d6 Piercing",
        "properties": "Thrown (Range 20/60), Versatile (1d8)",
        "mastery": "Sap",
        "weight": "3 lb.",
        "cost": "1 GP"
      }
    },
    {
      "title": "Dart",
      "fields": {
        "group": "Simple Ranged Weapons",
        "damage": "1d4 Piercing",
        "properties": "Finesse, Thrown (Range 20/60)",
        "mastery": "Vex",
        "weight": "1/4 lb.",
        "cost": "5 CP"
      }
    },
    {
      "title": "Light Crossbow",
      "fields": {
        "group": "Simple Ranged Weapons",
        "damage": "1d8 Piercing",
        "properties": "Ammunition (Range 80/320; Bolt), Loading, Two-Handed",
        "mastery": "Slow",
        "weight": "5 lb.",
        "cost": "25 GP"
      }
    },
    {
      "title": "Shortbow",
      "fields": {
        "group": "Simple Ranged Weapons",
        "damage": "1d6 Piercing",
        "properties": "Ammunition (Range 80/320; Arrow), Two-Handed",
        "mastery": "Vex",
        "weight": "2 lb.",
        "cost": "25 GP"
      }
    },
    {
      "title": "Sling",
      "fields": {
        "group": "Simple Ranged Weapons",
        "damage": "1d4 Bludgeoning",
        "properties": "Ammunition (Range 30/120; Bullet)",
        "mastery": "Slow",
        "weight": "-",
        "cost": "1 SP"
      }
    },
    {
      "title": "Battleaxe",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d8 Slashing",
        "properties": "Versatile (1d10)",
        "mastery": "Topple",
        "weight": "4 lb.",
        "cost": "10 GP"
      }
    },
    {
      "title": "Flail",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d8 Bludgeoning",
        "properties": "-",
        "mastery": "Sap",
        "weight": "2 lb.",
        "cost": "10 GP"
      }
    },
    {
      "title": "Glaive",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d10 Slashing",
        "properties": "Heavy, Reach, Two-Handed",
        "mastery": "Graze",
        "weight": "6 lb.",
        "cost": "20 GP"
      }
    },
    {
      "title": "Greataxe",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d12 Slashing",
        "properties": "Heavy, Two-Handed",
        "mastery": "Cleave",
        "weight": "7 lb.",
        "cost": "30 GP"
      }
    },
    {
      "title": "Greatsword",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "2d6 Slashing",
        "properties": "Heavy, Two-Handed",
        "mastery": "Graze",
        "weight": "6 lb.",
        "cost": "50 GP"
      }
    },
    {
      "title": "Halberd",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d10 Slashing",
        "properties": "Heavy, Reach, Two-Handed",
        "mastery": "Cleave",
        "weight": "6 lb.",
        "cost": "20 GP"
      }
    },
    {
      "title": "Lance",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d10 Piercing",
        "properties": "Heavy, Reach, Two-Handed (unless mounted)",
        "mastery": "Topple",
        "weight": "6 lb.",
        "cost": "10 GP"
      }
    },
    {
      "title": "Longsword",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d8 Slashing",
        "properties": "Versatile (1d10)",
        "mastery": "Sap",
        "weight": "3 lb.",
        "cost": "15 GP"
      }
    },
    {
      "title": "Maul",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "2d6 Bludgeoning",
        "properties": "Heavy, Two-Handed",
        "mastery": "Topple",
        "weight": "10 lb.",
        "cost": "10 GP"
      }
    },
    {
      "title": "Morningstar",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d8 Piercing",
        "properties": "-",
        "mastery": "Sap",
        "weight": "4 lb.",
        "cost": "15 GP"
      }
    },
    {
      "title": "Pike",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d10 Piercing",
        "properties": "Heavy, Reach, Two-Handed",
        "mastery": "Push",
        "weight": "18 lb.",
        "cost": "5 GP"
      }
    },
    {
      "title": "Rapier",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d8 Piercing",
        "properties": "Finesse",
        "mastery": "Vex",
        "weight": "2 lb.",
        "cost": "25 GP"
      }
    },
    {
      "title": "Scimitar",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d6 Slashing",
        "properties": "Finesse, Light",
        "mastery": "Nick",
        "weight": "3 lb.",
        "cost": "25 GP"
      }
    },
    {
      "title": "Shortsword",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d6 Piercing",
        "properties": "Finesse, Light",
        "mastery": "Vex",
        "weight": "2 lb.",
        "cost": "10 GP"
      }
    },
    {
      "title": "Trident",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d8 Piercing",
        "properties": "Thrown (Range 20/60), Versatile (1d10)",
        "mastery": "Topple",
        "weight": "4 lb.",
        "cost": "5 GP"
      }
    },
    {
      "title": "Warhammer",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d8 Bludgeoning",
        "properties": "Versatile (1d10)",
        "mastery": "Push",
        "weight": "5 lb.",
        "cost": "15 GP"
      }
    },
    {
      "title": "War Pick",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d8 Piercing",
        "properties": "Versatile (1d10)",
        "mastery": "Sap",
        "weight": "2 lb.",
        "cost": "5 GP"
      }
    },
    {
      "title": "Whip",
      "fields": {
        "group": "Martial Melee Weapons",
        "damage": "1d4 Slashing",
        "properties": "Finesse, Reach",
        "mastery": "Slow",
        "weight": "3 lb.",
        "cost": "2 GP"
      }
    },
    {
      "title": "Blowgun",
      "fields": {
        "group": "Martial Ranged Weapons",
        "damage": "1 Piercing",
        "properties": "Ammunition (Range 25/100; Needle), Loading",
        "mastery": "Vex",
        "weight": "1 lb.",
        "cost": "10 GP"
      }
    },
    {
      "title": "Hand Crossbow",
      "fields": {
        "group": "Martial Ranged Weapons",
        "damage": "1d6 Piercing",
        "properties": "Ammunition (Range 30/120; Bolt), Light, Loading",
        "mastery": "Vex",
        "weight": "3 lb.",
        "cost": "75 GP"
      }
    },
    {
      "title": "Heavy Crossbow",
      "fields": {
        "group": "Martial Ranged Weapons",
        "damage": "1d10 Piercing",
        "properties": "Ammunition (Range 100/400; Bolt), Heavy, Loading, Two-Handed",
        "mastery": "Push",
        "weight": "18 lb.",
        "cost": "50 GP"
      }
    },
    {
      "title": "Longbow",
      "fields": {
        "group": "Martial Ranged Weapons",
        "damage": "1d8 Piercing",
        "properties": "Ammunition (Range 150/600; Arrow), Heavy, Two-Handed",
        "mastery": "Slow",
        "weight": "2 lb.",
        "cost": "50 GP"
      }
    },
    {
      "title": "Musket",
      "fields": {
        "group": "Martial Ranged Weapons",
        "damage": "1d12 Piercing",
        "properties": "Ammunition (Range 40/120; Bullet), Loading, Two-Handed",
        "mastery": "Slow",
        "weight": "10 lb.",
        "cost": "500 GP"
      }
    },
    {
      "title": "Pistol",
      "fields": {
        "group": "Martial Ranged Weapons",
        "damage": "1d10 Piercing",
        "properties": "Ammunition (Range 30/90; Bullet), Loading",
        "mastery": "Vex",
        "weight": "3 lb.",
        "cost": "250 GP"
      }
    }
  ],
  "armor": [
    {
      "title": "Padded Armor",
      "fields": {
        "group": "Light Armor (1 Minute to Don or Doff)",
        "ac": "11 + Dex modifier",
        "strength": "-",
        "stealth": "Disadvantage",
        "weight": "8 lb.",
        "cost": "5 GP"
      }
    },
    {
      "title": "Leather Armor",
      "fields": {
        "group": "Light Armor (1 Minute to Don or Doff)",
        "ac": "11 + Dex modifier",
        "strength": "-",
        "stealth": "-",
        "weight": "10 lb.",
        "cost": "10 GP"
      }
    },
    {
      "title": "Studded Leather Armor",
      "fields": {
        "group": "Light Armor (1 Minute to Don or Doff)",
        "ac": "12 + Dex modifier",
        "strength": "-",
        "stealth": "-",
        "weight": "13 lb.",
        "cost": "45 GP"
      }
    },
    {
      "title": "Hide Armor",
      "fields": {
        "group": "Medium Armor (5 Minutes to Don and 1 Minute to Doff)",
        "ac": "12 + Dex modifier (max 2)",
        "strength": "-",
        "stealth": "-",
        "weight": "12 lb.",
        "cost": "10 GP"
      }
    },
    {
      "title": "Chain Shirt",
      "fields": {
        "group": "Medium Armor (5 Minutes to Don and 1 Minute to Doff)",
        "ac": "13 + Dex modifier (max 2)",
        "strength": "-",
        "stealth": "-",
        "weight": "20 lb.",
        "cost": "50 GP"
      }
    },
    {
      "title": "Scale Mail",
      "fields": {
        "group": "Medium Armor (5 Minutes to Don and 1 Minute to Doff)",
        "ac": "14 + Dex modifier (max 2)",
        "strength": "-",
        "stealth": "Disadvantage",
        "weight": "45 lb.",
        "cost": "50 GP"
      }
    },
    {
      "title": "Breastplate",
      "fields": {
        "group": "Medium Armor (5 Minutes to Don and 1 Minute to Doff)",
        "ac": "14 + Dex modifier (max 2)",
        "strength": "-",
        "stealth": "-",
        "weight": "20 lb.",
        "cost": "400 GP"
      }
    },
    {
      "title": "Half Plate Armor",
      "fields": {
        "group": "Medium Armor (5 Minutes to Don and 1 Minute to Doff)",
        "ac": "15 + Dex modifier (max 2)",
        "strength": "-",
        "stealth": "Disadvantage",
        "weight": "40 lb.",
        "cost": "750 GP"
      }
    },
    {
      "title": "Ring Mail",
      "fields": {
        "group": "Heavy Armor (10 Minutes to Don and 5 Minutes to Doff)",
        "ac": "14",
        "strength": "-",
        "stealth": "Disadvantage",
        "weight": "40 lb.",
        "cost": "30 GP"
      }
    },
    {
      "title": "Chain Mail",
      "fields": {
        "group": "Heavy Armor (10 Minutes to Don and 5 Minutes to Doff)",
        "ac": "16",
        "strength": "Str 13",
        "stealth": "Disadvantage",
        "weight": "55 lb.",
        "cost": "75 GP"
      }
    },
    {
      "title": "Splint Armor",
      "fields": {
        "group": "Heavy Armor (10 Minutes to Don and 5 Minutes to Doff)",
        "ac": "17",
        "strength": "Str 15",
        "stealth": "Disadvantage",
        "weight": "60 lb.",
        "cost": "200 GP"
      }
    },
    {
      "title": "Plate Armor",
      "fields": {
        "group": "Heavy Armor (10 Minutes to Don and 5 Minutes to Doff)",
        "ac": "18",
        "strength": "Str 15",
        "stealth": "Disadvantage",
        "weight": "65 lb.",
        "cost": "1,500 GP"
      }
    },
    {
      "title": "Shield",
      "fields": {
        "group": "Shield (Utilize Action to Don or Doff)",
        "ac": "+2",
        "strength": "-",
        "stealth": "-",
        "weight": "6 lb.",
        "cost": "10 GP"
      }
    }
  ],
  "gear": [
    {
      "title": "Acid",
      "fields": {
        "weight": "1 lb.",
        "cost": "25 GP"
      }
    },
    {
      "title": "Alchemist's Fire",
      "fields": {
        "weight": "1 lb.",
        "cost": "50 GP"
      }
    },
    {
      "title": "Ammunition",
      "fields": {
        "weight": "Varies",
        "cost": "Varies"
      }
    },
    {
      "title": "Antitoxin",
      "fields": {
        "weight": "-",
        "cost": "50 GP"
      }
    },
    {
      "title": "Arcane Focus",
      "fields": {
        "weight": "Varies",
        "cost": "Varies"
      }
    },
    {
      "title": "Backpack",
      "fields": {
        "weight": "5 lb.",
        "cost": "2 GP"
      }
    },
    {
      "title": "Ball Bearings",
      "fields": {
        "weight": "2 lb.",
        "cost": "1 GP"
      }
    },
    {
      "title": "Barrel",
      "fields": {
        "weight": "70 lb.",
        "cost": "2 GP"
      }
    },
    {
      "title": "Basket",
      "fields": {
        "weight": "2 lb.",
        "cost": "4 SP"
      }
    },
    {
      "title": "Bedroll",
      "fields": {
        "weight": "7 lb.",
        "cost": "1 GP"
      }
    },
    {
      "title": "Bell",
      "fields": {
        "weight": "-",
        "cost": "1 GP"
      }
    },
    {
      "title": "Blanket",
      "fields": {
        "weight": "3 lb.",
        "cost": "5 SP"
      }
    },
    {
      "title": "Block and Tackle",
      "fields": {
        "weight": "5 lb.",
        "cost": "1 GP"
      }
    },
    {
      "title": "Book",
      "fields": {
        "weight": "5 lb.",
        "cost": "25 GP"
      }
    },
    {
      "title": "Bottle, Glass",
      "fields": {
        "weight": "2 lb.",
        "cost": "2 GP"
      }
    },
    {
      "title": "Bucket",
      "fields": {
        "weight": "2 lb.",
        "cost": "5 CP"
      }
    },
    {
      "title": "Burglar's Pack",
      "fields": {
        "weight": "42 lb.",
        "cost": "16 GP"
      }
    },
    {
      "title": "Caltrops",
      "fields": {
        "weight": "2 lb.",
        "cost": "1 GP"
      }
    },
    {
      "title": "Candle",
      "fields": {
        "weight": "-",
        "cost": "1 CP"
      }
    },
    {
      "title": "Case, Crossbow Bolt",
      "fields": {
        "weight": "1 lb.",
        "cost": "1 GP"
      }
    },
    {
      "title": "Case, Map or Scroll",
      "fields": {
        "weight": "1 lb.",
        "cost": "1 GP"
      }
    },
    {
      "title": "Chain",
      "fields": {
        "weight": "10 lb.",
        "cost": "5 GP"
      }
    },
    {
      "title": "Chest",
      "fields": {
        "weight": "25 lb.",
        "cost": "5 GP"
      }
    },
    {
      "title": "Climber's Kit",
      "fields": {
        "weight": "12 lb.",
        "cost": "25 GP"
      }
    },
    {
      "title": "Clothes, Fine",
      "fields": {
        "weight": "6 lb.",
        "cost": "15 GP"
      }
    },
    {
      "title": "Clothes, Traveler's",
      "fields": {
        "weight": "4 lb.",
        "cost": "2 GP"
      }
    },
    {
      "title": "Component Pouch",
      "fields": {
        "weight": "2 lb.",
        "cost": "25 GP"
      }
    },
    {
      "title": "Costume",
      "fields": {
        "weight": "4 lb.",
        "cost": "5 GP"
      }
    },
    {
      "title": "Crowbar",
      "fields": {
        "weight": "5 lb.",
        "cost": "2 GP"
      }
    },
    {
      "title": "Diplomat's Pack",
      "fields": {
        "weight": "39 lb.",
        "cost": "39 GP"
      }
    },
    {
      "title": "Druidic Focus",
      "fields": {
        "weight": "Varies",
        "cost": "Varies"
      }
    },
    {
      "title": "Dungeoneer's Pack",
      "fields": {
        "weight": "55 lb.",
        "cost": "12 GP"
      }
    },
    {
      "title": "Entertainer's Pack",
      "fields": {
        "weight": "581⁄2 lb.",
        "cost": "40 GP"
      }
    },
    {
      "title": "Explorer's Pack",
      "fields": {
        "weight": "55 lb.",
        "cost": "10 GP"
      }
    },
    {
      "title": "Flask",
      "fields": {
        "weight": "1 lb.",
        "cost": "2 CP"
      }
    },
    {
      "title": "Grappling Hook",
      "fields": {
        "weight": "4 lb.",
        "cost": "2 GP"
      }
    },
    {
      "title": "Healer's Kit",
      "fields": {
        "weight": "3 lb.",
        "cost": "5 GP"
      }
    },
    {
      "title": "Holy Symbol",
      "fields": {
        "weight": "Varies",
        "cost": "Varies"
      }
    },
    {
      "title": "Holy Water",
      "fields": {
        "weight": "1 lb.",
        "cost": "25 GP"
      }
    },
    {
      "title": "Hunting Trap",
      "fields": {
        "weight": "25 lb.",
        "cost": "5 GP"
      }
    },
    {
      "title": "Ink",
      "fields": {
        "weight": "-",
        "cost": "10 GP"
      }
    },
    {
      "title": "Ink Pen",
      "fields": {
        "weight": "-",
        "cost": "2 CP"
      }
    },
    {
      "title": "Jug",
      "fields": {
        "weight": "4 lb.",
        "cost": "2 CP"
      }
    },
    {
      "title": "Ladder",
      "fields": {
        "weight": "25 lb.",
        "cost": "1 SP"
      }
    },
    {
      "title": "Lamp",
      "fields": {
        "weight": "1 lb.",
        "cost": "5 SP"
      }
    },
    {
      "title": "Lantern, Bullseye",
      "fields": {
        "weight": "2 lb.",
        "cost": "10 GP"
      }
    },
    {
      "title": "Lantern, Hooded",
      "fields": {
        "weight": "2 lb.",
        "cost": "5 GP"
      }
    },
    {
      "title": "Lock",
      "fields": {
        "weight": "1 lb.",
        "cost": "10 GP"
      }
    },
    {
      "title": "Magnifying Glass",
      "fields": {
        "weight": "-",
        "cost": "100 GP"
      }
    },
    {
      "title": "Manacles",
      "fields": {
        "weight": "6 lb.",
        "cost": "2 GP"
      }
    },
    {
      "title": "Map",
      "fields": {
        "weight": "-",
        "cost": "1 GP"
      }
    },
    {
      "title": "Mirror",
      "fields": {
        "weight": "1/2 lb.",
        "cost": "5 GP"
      }
    },
    {
      "title": "Net",
      "fields": {
        "weight": "3 lb.",
        "cost": "1 GP"
      }
    },
    {
      "title": "Oil",
      "fields": {
        "weight": "1 lb.",
        "cost": "1 SP"
      }
    },
    {
      "title": "Paper",
      "fields": {
        "weight": "-",
        "cost": "2 SP"
      }
    },
    {
      "title": "Parchment",
      "fields": {
        "weight": "-",
        "cost": "1 SP"
      }
    },
    {
      "title": "Perfume",
      "fields": {
        "weight": "-",
        "cost": "5 GP"
      }
    },
    {
      "title": "Poison, Basic",
      "fields": {
        "weight": "-",
        "cost": "100 GP"
      }
    },
    {
      "title": "Pole",
      "fields": {
        "weight": "7 lb.",
        "cost": "5 CP"
      }
    },
    {
      "title": "Pot, Iron",
      "fields": {
        "weight": "10 lb.",
        "cost": "2 GP"
      }
    },
    {
      "title": "Potion of Healing",
      "fields": {
        "weight": "1/2 lb.",
        "cost": "50 GP"
      }
    },
    {
      "title": "Pouch",
      "fields": {
        "weight": "1 lb.",
        "cost": "5 SP"
      }
    },
    {
      "title": "Priest's Pack",
      "fields": {
        "weight": "29 lb.",
        "cost": "33 GP"
      }
    },
    {
      "title": "Quiver",
      "fields": {
        "weight": "1 lb.",
        "cost": "1 GP"
      }
    },
    {
      "title": "Ram, Portable",
      "fields": {
        "weight": "35 lb.",
        "cost": "4 GP"
      }
    },
    {
      "title": "Rations",
      "fields": {
        "weight": "2 lb.",
        "cost": "5 SP"
      }
    },
    {
      "title": "Robe",
      "fields": {
        "weight": "4 lb.",
        "cost": "1 GP"
      }
    },
    {
      "title": "Rope",
      "fields": {
        "weight": "5 lb.",
        "cost": "1 GP"
      }
    },
    {
      "title": "Sack",
      "fields": {
        "weight": "1/2 lb.",
        "cost": "1 CP"
      }
    },
    {
      "title": "Scholar's Pack",
      "fields": {
        "weight": "22 lb.",
        "cost": "40 GP"
      }
    },
    {
      "title": "Shovel",
      "fields": {
        "weight": "5 lb.",
        "cost": "2 GP"
      }
    },
    {
      "title": "Signal Whistle",
      "fields": {
        "weight": "-",
        "cost": "5 CP"
      }
    },
    {
      "title": "Spell Scroll (Cantrip)",
      "fields": {
        "weight": "-",
        "cost": "30 GP"
      }
    },
    {
      "title": "Spell Scroll (Level 1)",
      "fields": {
        "weight": "-",
        "cost": "50 GP"
      }
    },
    {
      "title": "Spikes, Iron",
      "fields": {
        "weight": "5 lb.",
        "cost": "1 GP"
      }
    },
    {
      "title": "Spyglass",
      "fields": {
        "weight": "1 lb.",
        "cost": "1,000 GP"
      }
    },
    {
      "title": "String",
      "fields": {
        "weight": "-",
        "cost": "1 SP"
      }
    },
    {
      "title": "Tent",
      "fields": {
        "weight": "20 lb.",
        "cost": "2 GP"
      }
    },
    {
      "title": "Tinderbox",
      "fields": {
        "weight": "1 lb.",
        "cost": "5 SP"
      }
    },
    {
      "title": "Torch",
      "fields": {
        "weight": "1 lb.",
        "cost": "1 CP"
      }
    },
    {
      "title": "Vial",
      "fields": {
        "weight": "-",
        "cost": "1 GP"
      }
    },
    {
      "title": "Waterskin",
      "fields": {
        "weight": "5 lb. (full)",
        "cost": "2 SP"
      }
    }
  ],
  "abilityModifiers": [
    -5,
    -4,
    -4,
    -3,
    -3,
    -2,
    -2,
    -1,
    -1,
    0,
    0,
    1,
    1,
    2,
    2,
    3,
    3,
    4,
    4,
    5,
    5,
    6,
    6,
    7,
    7,
    8,
    8,
    9,
    9,
    10
  ],
  "proficiency": [
    2,
    2,
    2,
    2,
    3,
    3,
    3,
    3,
    4,
    4,
    4,
    4,
    5,
    5,
    5,
    5,
    6,
    6,
    6,
    6
  ],
  "scope": "Reviewed fields only: no feature effects, full character eligibility or automatic combat resolution."
};
function freeze(v){if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v)}return v}
export const SRD=freeze(raw);
