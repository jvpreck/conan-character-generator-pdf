import * as React from 'react';
import * as ReactDom from 'react-dom/client';
import { character } from './common/character';
import { CreationStep } from './common/decisionLog';
import { EventIdentity, Events } from './common/eventChannel';
import { History } from './components/history';
import { Page } from './pages/pageBase';
import { PageIdentity } from './pages/pageFactory';
import './styles/index.scss';

const creationSteps: { [page: number]: CreationStep } = {
  [PageIdentity.Options]: CreationStep.Options,
  [PageIdentity.RandomGeneration]: CreationStep.Options,
  [PageIdentity.Homeland]: CreationStep.Homeland,
  [PageIdentity.HomelandDetails]: CreationStep.Homeland,
  [PageIdentity.Attributes]: CreationStep.Attributes,
  [PageIdentity.AttributeAspects]: CreationStep.AttributeAspects,
  [PageIdentity.AttributeAspectDetails]: CreationStep.AttributeAspects,
  [PageIdentity.Caste]: CreationStep.Caste,
  [PageIdentity.CasteDetails]: CreationStep.Caste,
  [PageIdentity.Story]: CreationStep.Story,
  [PageIdentity.StoryDetails]: CreationStep.Story,
  [PageIdentity.Archetype]: CreationStep.Archetype,
  [PageIdentity.ArchetypeDetails]: CreationStep.Archetype,
  [PageIdentity.Nature]: CreationStep.Nature,
  [PageIdentity.NatureDetails]: CreationStep.Nature,
  [PageIdentity.Education]: CreationStep.Education,
  [PageIdentity.EducationDetails]: CreationStep.Education,
  [PageIdentity.ExiledBackground]: CreationStep.ExiledBackground,
  [PageIdentity.ExiledBackgroundDetails]: CreationStep.ExiledBackground,
  [PageIdentity.WarStory]: CreationStep.NotableEvent,
  [PageIdentity.WarStoryDetails]: CreationStep.NotableEvent,
  [PageIdentity.AttributesAndSkills]: CreationStep.AttributesAndSkills,
  [PageIdentity.TalentAndLanguages]: CreationStep.TalentAndLanguages,
  [PageIdentity.FortunePoints]: CreationStep.FortunePoints,
  [PageIdentity.Equipment]: CreationStep.Equipment,
  [PageIdentity.WeedOfSorcery]: CreationStep.WeedOfSorcery,
  [PageIdentity.Spells]: CreationStep.Spells,
};

class Application {
  private _activePage: PageIdentity;
  private _root: ReactDom.Root;

  constructor() {
    this._activePage = PageIdentity.Tools;
    this._root = ReactDom.createRoot(document.getElementById('app'));
  }

  start() {
    this.initialize();
    this.render();
  }

  private initialize() {
    Events.listen(EventIdentity.ShowPage, (page: PageIdentity) => {
      this.activatePage(page, false);
    });

    Events.listen(EventIdentity.HistoryBack, (page: PageIdentity) => {
      this.activatePage(page, true);
    });
  }

  private activatePage(page: PageIdentity, isHistory: boolean) {
    var body = document.getElementsByTagName('html')[0];
    if (body) {
      body.scrollTop = 0;
    }

    if (!isHistory) {
      const step = creationSteps[this._activePage];
      if (step) {
        character.recordEffects(step, character.update());
      }

      // Every later page is saved when it is entered. Saving it here as well would store
      // the wrong character for that page after going back through the history.
      if (character.steps.length === 0) {
        character.saveStep(this._activePage);
      }
    }

    if (character.pageQueue.length > 0) {
      this._activePage = character.pageQueue[0];
      character.pageQueue.splice(0, 1);
    } else {
      this._activePage = page;
    }

    if (!isHistory) {
      character.saveStep(this._activePage);
    }

    this.render();
  }

  private render() {
    this._root.render(
      React.createElement(Page, {
        page: this._activePage,
      })
    );
  }
}

const app = new Application();
app.start();
