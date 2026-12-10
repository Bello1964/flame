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

/** DELETE /admin/enquiries/:id: an erasure request from the sender, before retention ends. */
export function useDeleteEnquiry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiSend<undefined>('DELETE', `/admin/enquiries/${id}`),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: [...enquiriesKey, 'one', id] });
      void queryClient.invalidateQueries({ queryKey: [...enquiriesKey, 'list'] });
    },
  });
}
