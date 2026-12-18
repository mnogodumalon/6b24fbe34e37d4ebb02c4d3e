/**
 * Test abschließen — 3-Schritt-Wizard.
 * Steps: 1) Offenen Testeintrag wählen → 2) Ergebnis (erfolgreich?) und optional Anzahl → 3) Prüfen & abschließen.
 * Reads: testeintraege. Writes: testeintraege (update: status=abgeschlossen, erfolgreich, anzahl).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate, fieldLookup } from '@/lib/journey';
import { useTestAbschliessenFlow } from '@/lib/journey/flows/TestAbschliessen';
import { tx } from '@/i18n';

export default function TestAbschliessenPage() {
  const [step, setStep] = useState(1);
  const flow = useTestAbschliessenFlow({
    steps: { testeintraege: 1, erfolgreich: 2, anzahl: 2 },
    items: {
      testeintraege: r => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: [fieldDate(r, 'testdatum'), fieldLookup(r, 'prioritaet')?.label].filter(Boolean).join(' · '),
        status: fieldLookup(r, 'status') ?? undefined,
      }),
    },
  });

  return (
    <IntentWizardShell
      title={tx('Test abschließen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Einen Testeintrag abschließen und festhalten, ob er erfolgreich war.'),
        needs: [tx('Den offenen Testeintrag'), tx('Das Ergebnis des Tests')],
      }}
    >
      <WizardStep label={tx('Testeintrag')} description={tx('Welcher offene oder laufende Test soll abgeschlossen werden?')}>
        <EntitySelectStep
          {...flow.picks.testeintraege.select}
          {...flow.pick('testeintraege')}
          searchPlaceholder={tx('Titel oder Beschreibung suchen …')}
          emptyText={tx('Es gibt keinen offenen oder laufenden Testeintrag.')}
        />
      </WizardStep>
      <WizardStep
        label={tx('Ergebnis')}
        description={tx('War der Test erfolgreich? Die Anzahl kannst du optional ergänzen.')}
        needs={['testeintraege']}
      >
        <div className="space-y-4">
          <Bound form={flow.forms.testeintraege} name="erfolgreich" />
          <Bound form={flow.forms.testeintraege} name="anzahl" />
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'status', label: tx('Neuer Status'), value: tx('Abgeschlossen') }]}
            whatHappensNext={tx('Der Testeintrag wird auf „Abgeschlossen“ gesetzt und das Ergebnis gespeichert.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
          whatHappensNext={tx('Der Test ist abgeschlossen. Mit „Noch einmal“ schließt du den nächsten ab.')}
        />
      )}
    </IntentWizardShell>
  );
}
