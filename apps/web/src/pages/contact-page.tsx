import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CircleCheck, Loader2, Send } from 'lucide-react';
import {
  ENQUIRY_LIMITS as L,
  ENQUIRY_RETENTION_MONTHS,
  SITE_PAGE_META,
  type EnquiryCreateInput,
} from '@flame/shared';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormAlert } from '@/features/account/public-page-frame';
import { useSession } from '@/features/auth/session';
import { useSendEnquiry } from '@/features/enquiries/api';
import { Eyebrow } from '@/features/landing/editorial';
import { PageIntro, PublicPageShell } from '@/features/landing/product-page';
import { WRAP } from '@/features/landing/styles';
import { ApiError, errorMessage, fieldErrorsOf } from '@/lib/api-client';
import { cn } from '@/lib/utils';

/*
 * /contact: the public contact form (SEO PR C2). A page of its own, loaded when visited
 * (the form libraries stay out of the main bundle); the server still writes its title,
 * description and canonical address. The API validates everything again; see
 * apps/api/src/modules/enquiries.
 */

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `At most ${String(max)} characters`);

const schema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(L.name),
  email: z
    .string()
    .trim()
    .min(1, 'Enter your work email')
    .max(L.email)
    .pipe(z.email('Enter a valid email address')),
  organisation: z.string().trim().min(1, 'Enter your organisation').max(L.organisation),
  jobTitle: optional(L.jobTitle),
  phone: optional(L.phone).refine((v) => v === '' || /^[0-9+()\-.\s]{5,}$/.test(v), {
    message: 'Use digits, spaces and + ( ) - . only',
  }),
  message: z
    .string()
    .trim()
    .min(L.messageMin, `Write at least ${String(L.messageMin)} characters`)
    .max(L.messageMax, `At most ${String(L.messageMax)} characters`),
  privacyAccepted: z.boolean().refine((v) => v, 'Tick the box to agree to the privacy notice'),
  /** Honeypot, sent as `website`; named so browsers' autofill leaves it alone. */
  hpTrap: z.string(),
});
type Values = z.infer<typeof schema>;

const FIELDS = ['name', 'email', 'organisation', 'jobTitle', 'phone', 'message'] as const;

const NEXT = [
  'We read every message ourselves and reply by email.',
  'You will get an automatic receipt at the address you give. It repeats nothing you wrote.',
  `Your message is kept for ${String(ENQUIRY_RETENTION_MONTHS)} months, then deleted automatically.`,
];

function sendErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 429) {
    return 'Too many messages from here. Wait an hour and try again.';
  }
  return errorMessage(error);
}

function EnquiryForm({ onSent }: { onSent: () => void }) {
  const send = useSendEnquiry();
  const session = useSession();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      email: '',
      organisation: '',
      jobTitle: '',
      phone: '',
      message: '',
      privacyAccepted: false,
      hpTrap: '',
    },
  });
  const messageLength = useWatch({ control, name: 'message' }).length;

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    const { hpTrap, ...fields } = values;
    const body: EnquiryCreateInput = {
      ...fields,
      jobTitle: fields.jobTitle || null,
      phone: fields.phone || null,
      privacyAccepted: true,
      website: hpTrap,
    };
    send.mutate(body, {
      onSuccess: onSent,
      onError: (error) => {
        let mapped = false;
        for (const [field, messages] of Object.entries(fieldErrorsOf(error))) {
          const target = FIELDS.find((f) => f === field);
          if (target && messages[0]) {
            setError(target, { type: 'server', message: messages[0] });
            mapped = true;
          }
        }
        if (!mapped) setFormError(sendErrorMessage(error));
      },
    });
  });

  // While a signed-in visitor's CSRF token is loading, the button waits.
  const waiting = session.isPending;

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="grid gap-5" aria-label="Contact">
      <FormAlert message={formError} />
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Name" required error={errors.name?.message}>
          {(c) => <Input autoComplete="name" {...c} {...register('name')} />}
        </FormField>
        <FormField label="Work email" required error={errors.email?.message}>
          {(c) => <Input type="email" autoComplete="email" {...c} {...register('email')} />}
        </FormField>
        <FormField label="Organisation" required error={errors.organisation?.message}>
          {(c) => <Input autoComplete="organization" {...c} {...register('organisation')} />}
        </FormField>
        <FormField label="Job title" error={errors.jobTitle?.message}>
          {(c) => <Input autoComplete="organization-title" {...c} {...register('jobTitle')} />}
        </FormField>
        <FormField label="Phone" error={errors.phone?.message}>
          {(c) => <Input type="tel" autoComplete="tel" {...c} {...register('phone')} />}
        </FormField>
      </div>
      <FormField
        label="Message"
        required
        description={`What you flare or vent, where, and what you need. ${String(messageLength)} of ${String(L.messageMax)} characters.`}
        error={errors.message?.message}
      >
        {(c) => <Textarea rows={7} {...c} {...register('message')} />}
      </FormField>
      {/* Honeypot: hidden from people and from assistive technology; bots fill it in. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="contact-hp">Leave this empty</label>
        <input
          id="contact-hp"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          data-1p-ignore
          data-lpignore="true"
          {...register('hpTrap')}
        />
      </div>
      <div className="grid gap-1.5">
        <div className="flex items-start gap-3">
          <input
            id="contact-privacy"
            type="checkbox"
            className="mt-1 size-4 shrink-0 accent-primary"
            aria-invalid={Boolean(errors.privacyAccepted)}
            aria-describedby={errors.privacyAccepted ? 'contact-privacy-error' : undefined}
            {...register('privacyAccepted')}
          />
          <label htmlFor="contact-privacy" className="text-sm leading-relaxed">
            I have read the {/* A new tab, so what has been typed here is not lost. */}
            <Link
              to="/privacy"
              target="_blank"
              rel="noopener"
              className="font-medium text-oxide underline underline-offset-4"
            >
              privacy notice<span className="sr-only"> (opens in a new tab)</span>
            </Link>
            , which explains how my message is used and that it is deleted after{' '}
            {ENQUIRY_RETENTION_MONTHS} months.
            <span className="text-destructive" aria-hidden>
              {' '}
              *
            </span>
          </label>
        </div>
        {errors.privacyAccepted && (
          <p id="contact-privacy-error" className="text-xs text-destructive" role="alert">
            {errors.privacyAccepted.message}
          </p>
        )}
      </div>
      <div>
        <Button type="submit" size="lg" disabled={send.isPending || waiting}>
          {send.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
          {send.isPending ? 'Sending…' : 'Send message'}
        </Button>
      </div>
    </form>
  );
}

function Sent({ onAgain }: { onAgain: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <div role="status" className="grid gap-4 border-t border-basalt pt-8">
      <CircleCheck className="size-8 text-success" aria-hidden />
      <h2 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">
        Thank you. Your message has reached us.
      </h2>
      <p className="max-w-xl leading-relaxed text-muted-foreground">
        We will reply to the address you gave. A receipt is on its way there now; if it doesn’t
        arrive, check your spam folder.
      </p>
      <div>
        <Button variant="outline" onClick={onAgain}>
          Send another message
        </Button>
      </div>
    </div>
  );
}

export function ContactPage() {
  const [sent, setSent] = useState(false);
  return (
    <PublicPageShell title={SITE_PAGE_META.contact.title} closingCta={false}>
      <PageIntro
        name="Contact"
        eyebrow="Contact"
        title={
          <>
            Tell us about your <em className="text-oxide-on-dark">operations.</em>
          </>
        }
        lede="Flame is available by invitation while it grows. If you account for flaring or venting in Nigeria or West Africa, write to us and we will reply by email."
      />
      <section aria-label="Contact form" className="bg-limestone text-basalt">
        <div className={cn(WRAP, 'grid gap-12 py-20 md:py-28 lg:grid-cols-[4fr_8fr] lg:gap-24')}>
          <div>
            <Eyebrow>What happens next</Eyebrow>
            <ol className="mt-6 grid gap-4 border-t border-basalt pt-6">
              {NEXT.map((line, i) => (
                <li key={line} className="grid grid-cols-[2rem_1fr] gap-3 text-[0.9375rem]">
                  <span className="figure text-xs text-muted-foreground" aria-hidden>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="leading-relaxed text-muted-foreground">{line}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative">
            {sent ? (
              <Sent
                onAgain={() => {
                  setSent(false);
                }}
              />
            ) : (
              <EnquiryForm
                onSent={() => {
                  setSent(true);
                }}
              />
            )}
          </div>
        </div>
      </section>
    </PublicPageShell>
  );
}
