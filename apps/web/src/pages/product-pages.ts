import type { ComponentType } from 'react';
import type { ProductPage } from '@flame/shared';
import { GasFlaringPage } from './gas-flaring-page';
import { GasVentingPage } from './gas-venting-page';
import { HowItWorksPage } from './how-it-works-page';
import { NuprcReportingPage } from './nuprc-reporting-page';

/**
 * The product pages' components, by path. They are in the main bundle, not lazy chunks:
 * they are pre-rendered (src/entry-server.tsx), and hydrating a lazy route would first
 * render nothing and so not match the HTML already on screen.
 */
export const PRODUCT_PAGE_COMPONENTS: Record<ProductPage['path'], ComponentType> = {
  '/gas-flaring-emissions': GasFlaringPage,
  '/gas-venting-emissions': GasVentingPage,
  '/nuprc-reporting': NuprcReportingPage,
  '/how-it-works': HowItWorksPage,
};
