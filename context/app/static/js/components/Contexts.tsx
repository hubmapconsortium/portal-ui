import { useRequiredContext, createContext } from 'js/helpers/context';
import { AllEntities } from './types';

// TODO: Continue populating these types as we find more of the uses of the flask data and app contexts

export interface FlaskDataContextType {
  redirected_from?: string;
  entity: AllEntities; // Update to handle different entities.
  [key: string]: unknown;
  title?: string; // preview page title
  vis_lifted_uuid?: string;
  redirected?: boolean;
  redirectedFromId?: string | null;
  redirectedFromPipeline?: string | null;
  siblingIds?: string[];
  integrated?: boolean; // true if the entity is an integrated dataset
  cell_type_name?: string; // cell type name seeded server-side for the detail page title
}

export const FlaskDataContext = createContext<FlaskDataContextType>('FlaskDataContext');

/**
 * Access the flask data context.
 * For the time being, all non-listed keys will be typed as `unknown`.
 * If a key is `unknown`, TS will complain if you try to use it without
 * type-checking it or adding it to the context's type.
 * If you find that you're unable to use a key, please add it to the ContextType above.
 * @returns FlaskDataContextType - The contents of the `flask_data` object passed from the server
 */
export const useFlaskDataContext = () => useRequiredContext(FlaskDataContext);

export interface AppContextType {
  assetsEndpoint: string;
  entityEndpoint: string;
  baseElasticsearchEndpoint: string;
  elasticsearchEndpoint: string;
  /** Files index search endpoint; result hits are posted here directly. */
  filesElasticsearchEndpoint: string;
  /** Flask route serving cached files-index facet aggregations. */
  filesFacetsEndpoint: string;
  softAssayEndpoint: string;
  groupsToken: string;
  workspacesToken: string;
  workspacesEndpoint: string;
  userTemplatesEndpoint: string;
  ubkgEndpoint: string;
  scFindEndpoint: string;
  scFindIndexVersion?: string;
  ukvEndpoint: string;
  dataProductsEndpoint: string;
  gatewayEndpoint: string;
  protocolsClientToken: string;
  isAuthenticated: boolean;
  isWorkspacesUser: boolean;
  isHubmapUser: boolean;
  userEmail: string;
  userFirstName?: string;
  userLastName?: string;
  userGlobusId?: string;
  userGlobusAffiliation?: string;
  enableSaySeeMode?: boolean;
  enableFilesSearch?: boolean;
  /** DOI URL of the HuBMAP Data Portal paper, which users of portal data are asked to cite. */
  hubmapDataPortalPaperUrl: string;
  [key: string]: unknown;
}

export const AppContext = createContext<AppContextType>('AppContext');

/**
 * Access the App data context.
 * For the time being, all non-listed keys will be typed as `unknown`.
 * If a key is `unknown`, TS will complain if you try to use it without
 * type-checking it or adding it to the context's type.
 * If you find that you're unable to use a key, please add it to the ContextType above.
 * @returns AppContextType - The app configuration object passed from the server
 */
export const useAppContext = () => useRequiredContext(AppContext);
