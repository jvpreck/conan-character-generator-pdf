import * as React from 'react';
import { character } from '../common/character';
import { CreationStep } from '../common/decisionLog';
import { SetHeaderText } from '../common/extensions';
import { Navigation } from '../common/navigator';
import { AttributeImprovementCollection, AttributeImprovementCollectionMode } from '../components/attributeImprovement';
import { Button } from '../components/button';
import { CopyrightDisclaimer } from '../components/CopyrightDisclaimer';
import { AttributesHelper } from '../helpers/attributes';
import { IPageProperties, PageIdentity } from './pageFactory';

export class AttributesPage extends React.Component<IPageProperties, {}> {
  private _initialValues: number[];

  constructor(props: IPageProperties) {
    super(props);

    SetHeaderText('ATTRIBUTES');

    this._initialValues = character.attributes.map((a) => a.value);
  }

  render() {
    return (
      <div className="page">
        <div className="page-text">
          With your GM's permission, you can lower up to two attributes
          <br />
          and raise an equal amount of attributes by one point.
        </div>
        <div className="panel">
          <AttributeImprovementCollection mode={AttributeImprovementCollectionMode.Conan} points={0} />
        </div>
        <CopyrightDisclaimer />
        <Button text="ASPECTS" className="button-next" onClick={() => this.onNext()} />
      </div>
    );
  }

  private onNext() {
    const changes = character.attributes
      .filter((a, i) => a.value !== this._initialValues[i])
      .map((a) => `${AttributesHelper.getAttributeName(a.attribute)} ${a.value}`);
    character.decide(CreationStep.Attributes, 'Adjusted attributes', changes.join(', ') || 'None');

    Navigation.navigateToPage(PageIdentity.AttributeAspects);
  }
}
