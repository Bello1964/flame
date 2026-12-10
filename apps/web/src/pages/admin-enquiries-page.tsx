import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ArrowLeft, Mail, MailOpen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ENQUIRY_RETENTION_MONTHS, type EnquirySummaryDto } from '@flame/shared';
import { EmptyState, ErrorState } from '@/components/page-state';
import { RecordPageSkeleton, TableSkeleton } from '@/components/skeletons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useDeleteEnquiry, useEnquiries, useEnquiry } from '@/features/enquiries/api';
import { ConfirmButton } from '@/features/members/confirm-dialog';
import { PlatformAdminOnly } from '@/features/platform-admin/admin-only';
import { formatCount, formatDateTime } from '@/lib/format';

/**
 * /admin/enquiries and /admin/enquiries/:enquiryId: messages from the public contact form,
 * for Platform Administrators. Opening one records that it was read (audited). Each is
 * deleted automatically after the retention period.
 */
export function AdminEnquiriesPage() {
  const { enquiryId } = useParams();
  return (
    <PlatformAdminOnly>
      {enquiryId ? <EnquiryDetail id={enquiryId} /> : <Inbox />}
    </PlatformAdminOnly>
  );
}

function ReadBadge({ readAt }: { readAt: string | null }) {
  return readAt ? (
    <Badge variant="outline" className="font-normal text-muted-foreground">
      <MailOpen aria-hidden />
      Read
    </Badge>
  ) : (
    <Badge variant="outline" className="border-primary/40 font-normal text-primary">
      <Mail aria-hidden />
      New
    </Badge>
  );
}

function Inbox() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const enquiries = useEnquiries(page);
  const goTo = (next: number) => {
    setParams(next === 1 ? {} : { page: String(next) });
  };

  return (
    <section className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Enquiries</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Messages sent from the contact form, newest first. Each is deleted automatically{' '}
          {ENQUIRY_RETENTION_MONTHS} months after it arrived. Opening one records that you read it.
        </p>
      </header>

      {enquiries.isPending ? (
        <TableSkeleton columns={3} rows={4} label="Loading enquiries" />
      ) : enquiries.isError ? (
        <ErrorState
          title="Could not load enquiries"
          error={enquiries.error}
          onRetry={() => void enquiries.refetch()}
        />
      ) : enquiries.data.data.length === 0 ? (
        <EmptyState
          title={page === 1 ? 'No enquiries yet' : 'No enquiries on this page'}
          description={
            page === 1 ? 'Messages sent from the contact form will appear here.' : undefined
          }
        />
      ) : (
        <>
          <ul className="divide-y rounded-md border bg-card">
            {enquiries.data.data.map((e) => (
              <InboxRow key={e.id} enquiry={e} />
            ))}
          </ul>
          <Pager
            page={page}
            pageSize={enquiries.data.meta.pageSize}
            total={enquiries.data.meta.total}
            goTo={goTo}
          />
        </>
      )}
    </section>
  );
}

function InboxRow({ enquiry: e }: { enquiry: EnquirySummaryDto }) {
  return (
    <li>
      <Link
        to={`/admin/enquiries/${e.id}`}
        className="block space-y-1 p-4 outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className={e.readAt ? 'font-medium' : 'font-semibold'}>
            {e.name} · {e.organisation}
          </span>
          <span className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{formatDateTime(e.receivedAt)}</span>
            <ReadBadge readAt={e.readAt} />
          </span>
        </span>
        <span className="block text-sm text-muted-foreground">{e.excerpt}</span>
      </Link>
    </li>
  );
}

function Pager({
  page,
  pageSize,
  total,
  goTo,
}: {
  page: number;
  pageSize: number;
  total: number;
  goTo: (page: number) => void;
}) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  if (last === 1) {
    return <p className="text-sm text-muted-foreground">{formatCount(total)} in total</p>;
  }
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 text-sm">
      <p className="text-muted-foreground">
        Page {formatCount(page)} of {formatCount(last)} · {formatCount(total)} in total
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => {
            goTo(page - 1);
          }}
        >
          Newer
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= last}
          onClick={() => {
            goTo(page + 1);
          }}
        >
          Older
        </Button>
      </div>
    </nav>
  );
}

function EnquiryDetail({ id }: { id: string }) {
  const enquiry = useEnquiry(id);
  const remove = useDeleteEnquiry();
  const navigate = useNavigate();
  const back = (
    <Link
      to="/admin/enquiries"
      className="inline-flex items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline"
    >
      <ArrowLeft className="size-4" aria-hidden />
      All enquiries
    </Link>
  );

  if (enquiry.isPending) return <RecordPageSkeleton label="Loading enquiry" />;
  if (enquiry.isError) {
    return (
      <section className="space-y-4">
        {back}
        <ErrorState
          title="Could not load this enquiry"
          error={enquiry.error}
          onRetry={() => void enquiry.refetch()}
        />
      </section>
    );
  }
  const e = enquiry.data;
  const details: [string, string | null][] = [
    ['Email', e.email],
    ['Organisation', e.organisation],
    ['Job title', e.jobTitle],
    ['Phone', e.phone],
    ['Received', formatDateTime(e.receivedAt)],
    ['Privacy notice agreed', e.privacyNoticeVersion],
    ['Deleted automatically on', formatDateTime(e.deleteAfter)],
  ];

  return (
    <section className="space-y-6">
      {back}
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{e.name}</h1>
        <p className="text-sm text-muted-foreground">
          {e.readBy && e.readAt
            ? `First read by ${e.readBy.name} on ${formatDateTime(e.readAt)}`
            : 'Not read before'}
        </p>
      </header>
      <dl className="grid gap-x-6 gap-y-2 rounded-md border bg-card p-4 text-sm sm:grid-cols-[12rem_1fr]">
        {details.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="break-words">
              {value ?? <span className="text-muted-foreground">Not given</span>}
            </dd>
          </div>
        ))}
      </dl>
      <div className="space-y-2">
        <h2 className="text-sm font-medium">Message</h2>
        <p className="rounded-md border bg-card p-4 text-sm leading-relaxed whitespace-pre-wrap">
          {e.message}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <a href={`mailto:${e.email}?subject=${encodeURIComponent('Re: your message to Flame')}`}>
            <Mail aria-hidden />
            Reply by email
          </a>
        </Button>
        <ConfirmButton
          trigger={
            <Button variant="outline">
              <Trash2 aria-hidden />
              Delete on request
            </Button>
          }
          title={`Delete the enquiry from ${e.name}?`}
          description={
            <>
              <p>
                Use this when the sender asks for their message to be erased. The enquiry and the
                content and addresses of its emails are deleted now, not on{' '}
                {formatDateTime(e.deleteAfter)}. This cannot be undone; the deletion is audited.
              </p>
              <p>Copies already in a mailbox are not affected: delete those by hand.</p>
            </>
          }
          confirmLabel="Delete enquiry"
          pendingLabel="Deleting…"
          pending={remove.isPending}
          error={remove.error}
          onOpen={remove.reset}
          onConfirm={(done) => {
            remove.mutate(id, {
              onSuccess: () => {
                done();
                toast.success('Enquiry deleted.');
                void navigate('/admin/enquiries');
              },
            });
          }}
        />
      </div>
    </section>
  );
}
