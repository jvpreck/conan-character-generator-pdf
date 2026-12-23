import { ArchetypesHelper } from '../helpers/archetypes';
import { AttributesHelper } from '../helpers/attributes';
import { CastesHelper } from '../helpers/castes';
import { EducationsHelper } from '../helpers/educations';
import { EquipmentHelper, IArmorProperties, IWeaponProperties } from '../helpers/equipment';
import { ExiledBackgroundHelper } from '../helpers/exiledBackgrounds';
import { HomelandsHelper } from '../helpers/homelands';
import { NaturesHelper } from '../helpers/natures';
import { SkillsHelper } from '../helpers/skills';
import { SpellsHelper } from '../helpers/spells';
import { StoriesHelper } from '../helpers/stories';
import { TalentsHelper } from '../helpers/talents';
import { Character, Gender } from './character';
import { CreationStep } from './decisionLog';

const CEREMONIAL = 'Ceremonial ';

/** Format independent description of an exported character. Rendered by the Markdown and PDF exporters. */
export type Block =
  | { type: 'title'; text: string; subtitle: string }
  | { type: 'heading'; level: 2 | 3; text: string; newPage?: boolean }
  | { type: 'paragraph'; text: string; lead?: string }
  | { type: 'list'; items: string[] }
  | ITable
  | { type: 'cards'; cards: ICard[] };

export interface ITable {
  type: 'table';
  headers: string[];
  rows: string[][];
}

/** An attribute with its skills. */
export interface ICard {
  title: string;
  value: number;
  table: ITable;
}

function heading(level: 2 | 3, text: string): Block {
  return { type: 'heading', level, text };
}

function paragraph(text: string, lead?: string): Block {
  return { type: 'paragraph', text, lead };
}

function list(items: string[]): Block {
  return { type: 'list', items };
}

function table(headers: string[], rows: any[][]): ITable {
  const toText = (value: any) => (value === undefined || value === null ? '' : value.toString());
  return { type: 'table', headers, rows: rows.map((row) => row.map(toText)) };
}

export class CharacterDocument {
  static create(character: Character): Block[] {
    return [
      {
        type: 'title',
        text: character.name || 'Unnamed character',
        subtitle: 'Robert E. Howard’s Conan: Adventures in an Age Undreamed Of',
      },
      heading(2, 'Character Sheet'),
      CharacterDocument.identity(character),
      heading(3, 'Attributes & Skills'),
      paragraph('TN (target number) = attribute + Expertise.'),
      CharacterDocument.attributes(character),
      heading(3, 'Derived Values'),
      ...CharacterDocument.derived(character),
      heading(3, 'Talents'),
      CharacterDocument.talents(character),
      ...CharacterDocument.weapons(character),
      ...CharacterDocument.armor(character),
      ...CharacterDocument.spells(character),
      heading(3, 'Belongings'),
      list(character.equipment),
      heading(3, 'Languages'),
      list(character.languages),
      heading(3, 'Background'),
      ...CharacterDocument.background(character),
      { type: 'heading', level: 2, text: 'Annex: Decisions Taken During Creation', newPage: true },
      ...CharacterDocument.annex(character),
    ];
  }

  private static identity(character: Character): Block {
    const homeland = HomelandsHelper.getHomeland(character.homeland).name;
    const region = character.region && character.region !== homeland ? ` (${character.region})` : '';

    const rows = [
      ['Homeland', homeland + region],
      ['Caste', CastesHelper.getCaste(character.caste).name],
      ['Story', character.story],
      ['Trait', character.trait],
      ['Archetype', ArchetypesHelper.getArchetype(character.archetype).name],
      ['Nature', NaturesHelper.getNature(character.nature).name],
      ['Education', EducationsHelper.getEducation(character.education).name],
    ];

    if (character.isExile() && character.exiledBackground >= 0) {
      rows.push(['Exiled background', ExiledBackgroundHelper.getBackground(character.exiledBackground).name]);
    } else if (character.warStory) {
      rows.push(['Notable event', character.warStory]);
    }

    rows.push(
      ['Gender', Gender[character.gender]],
      ['Age', isNaN(character.age) ? '' : character.age.toString()],
      ['Appearance', character.appearance],
      ['Personality', character.personality]
    );

    return table(['', ''], rows);
  }

  private static attributes(character: Character): Block {
    const cards = character.attributes.map((attr) => {
      const rows = SkillsHelper.getSkillsForAttribute(attr.attribute).map((id) => {
        const skill = character.skills[id];
        return [SkillsHelper.getSkillName(skill.skill), skill.expertise, skill.focus, attr.value + skill.expertise];
      });

      return {
        title: AttributesHelper.getAttributeName(attr.attribute),
        value: attr.value,
        table: table(['Skill', 'Expertise', 'Focus', 'TN'], rows),
      };
    });

    return { type: 'cards', cards };
  }

  private static derived(character: Character): Block[] {
    const bonus = (value: number) => (value > 0 ? `+${value} [CD]` : 'None');
    const values = table(
      ['', ''],
      [
        ['Vigor', character.vigour],
        ['Resolve', character.resolve],
        ['Fortune points', character.fortunePoints],
        ['Gold', character.gold],
        ['Social standing', character.socialStanding],
        ['Melee damage bonus', bonus(character.meleeBonus)],
        ['Ranged damage bonus', bonus(character.rangedBonus)],
        ['Mental damage bonus', bonus(character.mentalBonus)],
      ]
    );

    // The resolve value matches the sheet on screen, which leaves these out.
    const notes: string[] = [];
    if (character.hasTalent('Jaded')) {
      notes.push(`+${character.talents['Jaded'].rank} from the Jaded talent`);
    }
    const spellCost = character.spells.reduce((sum, s) => {
      const spell = SpellsHelper.getSpell(s);
      return sum + (spell ? spell.cost : 0);
    }, 0);
    if (spellCost > 0) {
      notes.push(`-${spellCost} from the cost of spells`);
    }

    return notes.length > 0 ? [values, paragraph(`Not included in Resolve: ${notes.join(', ')}.`)] : [values];
  }

  private static talents(character: Character): Block {
    const rows = Object.keys(character.talents)
      .filter((name) => name.length > 0)
      .map((name) => {
        const talent = TalentsHelper.getTalent(name);
        return [
          name,
          character.talents[name].rank,
          SkillsHelper.getSkillName(TalentsHelper.getSkillForTalent(name)),
          talent ? talent.description : '',
        ];
      });

    if (character.ancientBloodline && character.bloodlineTalent) {
      const talent = TalentsHelper.getTalent(character.bloodlineTalent);
      rows.push([character.bloodlineTalent, 1, 'None', talent ? talent.description : '']);
    }

    return table(['Talent', 'Rank', 'Skill', 'Effect'], rows);
  }

  private static weapons(character: Character): Block[] {
    const rows: any[][] = [];

    character.equipment.concat([character.provenanceWeapon]).forEach((item) => {
      if (!item) {
        return;
      }

      const isCeremonial = item.indexOf(CEREMONIAL) === 0;
      const weapon = EquipmentHelper.getWeaponByName(isCeremonial ? item.substring(CEREMONIAL.length) : item);

      if (weapon) {
        const props = weapon.properties as IWeaponProperties;
        const qualities = isCeremonial ? props.qualities.concat(['Improvised']) : props.qualities;
        rows.push([
          (isCeremonial ? CEREMONIAL : '') + weapon.sheetName,
          props.range,
          EquipmentHelper.weaponSizeToString(props.size),
          `${isCeremonial ? props.damage - 1 : props.damage} [CD]`,
          qualities.filter((q) => q).join(', '),
        ]);
      }
    });

    return rows.length > 0
      ? [heading(3, 'Weapons'), table(['Weapon', 'Reach / Range', 'Size', 'Damage', 'Qualities'], rows)]
      : [];
  }

  private static armor(character: Character): Block[] {
    const rows: any[][] = [];

    character.equipment.forEach((item) => {
      const armor = EquipmentHelper.getArmorByName(item);
      if (armor) {
        const props = armor.properties as IArmorProperties;
        const qualities = props.qualities.filter((q) => q).join(', ');
        rows.push([armor.sheetName, props.head, props.torso, props.arms, props.legs, qualities]);
      }
    });

    return rows.length > 0
      ? [heading(3, 'Armor'), table(['Armor', 'Head', 'Torso', 'Arms', 'Legs', 'Qualities'], rows)]
      : [];
  }

  private static spells(character: Character): Block[] {
    const spells = character.spells.concat(character.pettyEnchantments);
    return spells.length > 0 ? [heading(3, 'Spells & Petty Enchantments'), list(spells)] : [];
  }

  private static background(character: Character): Block[] {
    const story = StoriesHelper.getStory(character.storyId);
    const nature = NaturesHelper.getNature(character.nature);
    const education = EducationsHelper.getEducation(character.education);

    return [
      paragraph(story.description, `${story.name}.`),
      paragraph(nature.description, `${nature.name}.`),
      paragraph(education.description, `${education.name}.`),
    ];
  }

  private static annex(character: Character): Block[] {
    const steps: CreationStep[] = [];
    character.decisions
      .map((d) => d.step)
      .concat(character.stepEffects.map((e) => e.step))
      .forEach((step) => {
        if (steps.indexOf(step) === -1) {
          steps.push(step);
        }
      });

    const blocks: Block[] = [];
    steps.forEach((step, i) => {
      blocks.push(heading(3, `${i + 1}. ${step}`));

      const decisions = character.decisions.filter((d) => d.step === step);
      if (decisions.length > 0) {
        const rows = decisions.map((d) => [d.label, d.choice, d.method]);
        blocks.push(table(['Decision', 'Choice', 'How'], rows));
      }

      const recorded = character.stepEffects.filter((e) => e.step === step)[0];
      if (recorded) {
        blocks.push(paragraph('', 'Result'), list(recorded.effects));
      }
    });

    return blocks;
  }
}
