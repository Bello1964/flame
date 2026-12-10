import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  DataResponse,
  EnquiryCreateInput,
  EnquiryDto,
  EnquirySummaryDto,
  ListResponse,
} from '@flame/shared';
import { apiGet, apiSend, withQuery } from '@/lib/api-client';

/** POST /enquiries: the public contact form. */
export function useSendEnquiry() {
  return useMutation({
    mutationFn: (body: EnquiryCreateInput) => apiSend<unknown>('POST', '/enquiries', body),
  });
}

const enquiriesKey = ['admin', 'enquiries'] as const;

/** The Platform Administrator inbox, a page at a time. */
export function useEnquiries(page: number) {
  return useQuery({
    queryKey: [...enquiriesKey, 'list', page],
    queryFn: ({ signal }) =>
      apiGet<ListResponse<EnquirySummaryDto>>(withQuery('/admin/enquiries', { page }), { signal }),
    placeholderData: keepPreviousData,
  });
}

/** One enquiry. Opening it records the first read, so the inbox list is refreshed after. */
export function useEnquiry(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: [...enquiriesKey, 'one', id],
    queryFn: async ({ signal }) => {
      const body = await apiGet<DataResponse<EnquiryDto>>(`/admin/enquiries/${id}`, { signal });
      void queryClient.invalidateQueries({ queryKey: [...enquiriesKey, 'list'] });
      return body.data;
    },
  });
}
