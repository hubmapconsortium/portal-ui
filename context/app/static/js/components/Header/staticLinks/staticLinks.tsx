import React from 'react';

import DeveloperBoardRounded from '@mui/icons-material/DeveloperBoardRounded';
import PreviewRounded from '@mui/icons-material/PreviewRounded';
import Button from '@mui/material/Button';

import { type DrawerSection } from 'js/shared-styles/Drawer';
import {
  AsctBIcon,
  EUIIcon,
  DataProductsIcon,
  OrganIcon,
  SearchIcon,
  SupportIcon,
  TutorialIcon,
  DonorIcon as UserIcon,
  VerifiedIcon,
} from 'js/shared-styles/icons';
import ExternalImageIcon from 'js/shared-styles/icons/ExternalImageIcon';
import { entityIconMap } from 'js/shared-styles/icons/entityIconMap';
import { contactUsUrl } from 'js/shared-styles/Links/ContactUsLink';
import { DrawerTitle } from 'js/shared-styles/Drawer/styles';
import NotificationBell from 'js/shared-styles/alerts/NotificationBell';
import { buildSearchLink } from 'js/components/search/store';
import { CenteredAlert } from 'js/components/style';
import { trackEvent } from 'js/helpers/trackers';
import AuthButton from '../AuthButton';
import { INTEGRATED_MAPS_DESCRIPTION_SHORT } from 'js/global-constants';

export const resourceLinks: DrawerSection[] = [
  {
    sectionTitle: 'User Guides',
    items: [
      {
        label: 'Tutorials',
        description: 'Learn more about how to explore the data portal.',
        icon: <TutorialIcon color="primary" />,
        href: '/tutorials',
      },
    ],
  },
  {
    sectionTitle: 'Consortium Resources',
    items: [
      {
        label: 'Consortium FAQ',
        description: 'Explore frequently asked question about the HuBMAP Consortium.',
        icon: <ExternalImageIcon icon="hubmapConsortium" />,
        href: 'https://docs.hubmapconsortium.org/faq',
      },
      {
        label: 'About HuBMAP',
        description: 'Learn more about the HuBMAP Consortium.',
        icon: <ExternalImageIcon icon="hubmapConsortium" />,
        href: 'https://docs.hubmapconsortium.org/about',
      },
    ],
  },
  {
    sectionTitle: 'Developer Resources',
    items: [
      {
        label: 'Technical Documentation',
        description: 'Browse documentation about the development of HuBMAP resources.',
        icon: <DeveloperBoardRounded color="primary" />,
        href: 'https://docs.hubmapconsortium.org/faq',
      },
    ],
  },
  {
    sectionTitle: 'Previews',
    items: [
      {
        label: '3D Tissue Maps',
        description: 'View a 3D tissue map of a LSFM dataset of a kidney.',
        icon: <PreviewRounded color="primary" />,
        href: '/preview/3d-tissue-maps',
      },
      {
        label: 'Multimodal Molecular Imaging Data',
        description: 'Visualize multimodal molecular imaging data of IMS and MxIF of the kidney.',
        icon: <PreviewRounded color="primary" />,
        href: '/preview/multimodal-molecular-imaging-data',
      },
      {
        label: 'Multimodal Mass Spectrometry Imaging Data',
        description: 'Visualize a 2D/3D preview of multimodal mass spectrometry imaging data of the liver.',
        icon: <PreviewRounded color="primary" />,
        href: '/preview/multimodal-mass-spectrometry-imaging-data',
      },
      {
        label: 'Cell Type Annotations',
        description: 'Preview sample cell annotations from Cell Ontology of scRNA-seq datasets.',
        icon: <PreviewRounded color="primary" />,
        href: '/preview/cell-type-annotations',
      },
    ],
  },
];

function handleTrackButtonClick() {
  trackEvent({
    category: 'Header Navigation / Data',
    action: 'Help',
    label: 'Contact Support Button',
  });
}

const filesSearchLink = {
  label: 'Files (BETA)',
  description: 'Find files across datasets by file type, organ, and other metadata.',
  href: '/search/files',
  icon: <entityIconMap.File color="primary" />,
};

export const dataLinks = (enableFilesSearch = false): DrawerSection[] => [
  {
    sectionTitle: 'Datasets',
    items: [
      {
        label: 'Datasets',
        description: 'Find datasets by dataset type, organs, pipelines, and other metadata.',
        href: buildSearchLink({
          entity_type: 'Dataset',
        }),
        icon: <entityIconMap.Dataset color="primary" />,
      },
      {
        label: 'Biomarker & Cell Type Search',
        description: 'Find datasets by biomarker abundance or cell types.',
        href: '/search/biomarkers-cell-types',
        icon: <SearchIcon color="primary" />,
      },
      ...(enableFilesSearch ? [filesSearchLink] : []),
    ],
  },
  {
    sectionTitle: 'Biological Knowledge References',
    items: [
      {
        label: 'Organs',
        description:
          'Explore organs through spatial visualizations, reference-based analyses, and other relevant data.',
        href: '/organs',
        icon: <OrganIcon color="primary" />,
      },
      {
        label: 'Biomarkers',
        description: 'Explore biomarkers and find detailed information on associated organs, cell types, and datasets.',
        href: '/biomarkers',
        icon: <entityIconMap.Gene color="primary" />,
      },
      {
        label: 'Cell Types',
        description:
          'Explore cell types and discover information on associated organs, defining biomarkers and datasets with annotated cell types.',
        href: '/cell-types',
        icon: <entityIconMap.CellType color="primary" />,
      },
    ],
  },
  {
    sectionTitle: 'Curated Dataset Compilations',
    items: [
      {
        label: 'Collections',
        description: 'Navigate through collections of related datasets.',
        href: '/collections',
        icon: <entityIconMap.Collection color="primary" />,
      },
      {
        label: 'Publications',
        description: 'View preprints and publications that generated or used HuBMAP data.',
        href: '/publications',
        icon: <entityIconMap.Publication color="primary" />,
      },
      {
        label: 'HuBMAP Integrated Maps',
        description: INTEGRATED_MAPS_DESCRIPTION_SHORT,
        href: '/integrated-maps',
        icon: <DataProductsIcon color="primary" />,
      },
    ],
  },
  {
    sectionTitle: 'Supplemental Queries by Source',
    items: [
      {
        label: 'Samples',
        description: 'Find samples by organ and other metadata, and discover derived datasets.',
        href: buildSearchLink({
          entity_type: 'Sample',
        }),
        icon: <entityIconMap.Sample color="primary" />,
      },
      {
        label: 'Donors',
        description: 'Find donors by age, race and other metadata, and discover derived samples and datasets.',
        href: buildSearchLink({
          entity_type: 'Donor',
        }),
        icon: <entityIconMap.Donor color="primary" />,
      },
    ],
  },
  {
    sectionTitle: "Can't find what you're looking for?",
    titleProps: { sx: { color: 'common.link' } },
    items: [
      <Button
        key="contact-support"
        startIcon={<SupportIcon />}
        href={contactUsUrl}
        onClick={handleTrackButtonClick}
        variant="outlined"
        fullWidth
      >
        Contact Support
      </Button>,
    ],
  },
];

export const toolsAndAppsLinks: DrawerSection[] = [
  {
    sectionTitle: 'Data',
    items: [
      {
        label: 'HuBMAP Data Portal',
        description:
          'Explore, visualize and download consortium-generated spatial and single cell data for the human body.',
        href: '/',
        icon: <ExternalImageIcon icon="dataPortal" />,
      },
    ],
  },
  {
    sectionTitle: 'Atlas',
    items: [
      {
        label: 'Human Reference Atlas',
        description:
          'Use the HRA Portal to access atlas data, explore atlas functionality, and contribute to the Human Reference Atlas.',
        href: 'https://humanatlas.io/',
        icon: <ExternalImageIcon icon="hra" />,
      },
      {
        label: 'Exploration User Interface (EUI)',
        description:
          'Explore and validate spatially registered single-cell datasets in three-dimensions across organs.',
        href: 'https://apps.humanatlas.io/eui/',
        icon: <EUIIcon />,
      },
      {
        label: 'ASCT+B Reporter',
        description:
          'Explore and compare ASCT+B tables and construct validated panels for multiplexed antibody-based imaging (OMAPs) tables.',
        href: 'https://hubmapconsortium.github.io/ccf-asct-reporter/',
        icon: <AsctBIcon />,
      },
    ],
  },
  {
    sectionTitle: 'Analytical Tools',
    items: [
      {
        label: 'Azimuth',
        description:
          'View annotated, reference datasets to automate the processing, analysis, and interpretation of a new single-cell RNA-seq or ATAC-seq experiment.',
        href: 'https://azimuth.hubmapconsortium.org/',
        icon: <ExternalImageIcon icon="azimuth" />,
      },
      {
        label: 'FUSION',
        description:
          'Interact with spatial transcriptomics data integrated with histopathology, driven by artificial intelligence.',
        href: 'http://fusion.hubmapconsortium.org/?utm_source=hubmap',
        icon: <ExternalImageIcon icon="fusion" />,
      },
      {
        label: 'The Matrisome Portal',
        description: 'Centralized repository of computational tools and experimental resources for ECM research.',
        href: 'https://matrisome.org/',
        icon: <ExternalImageIcon icon="matrisome" />,
      },
      {
        label: 'Antibody Validation Reports',
        description:
          'Provide antibody details for multiplex imaging assays and capture data requested by journals for manuscript submission.',
        href: 'https://avr.xconsortia.org/',
        icon: <ExternalImageIcon icon="avr" />,
      },
    ],
  },
];

interface userLinksProps {
  isAuthenticated: boolean;
  isHubmapUser: boolean;
  userEmail: string;
  numPendingReceivedInvitations: number;
}
export const userLinks: (props: userLinksProps) => DrawerSection[] = ({
  isAuthenticated,
  isHubmapUser,
  userEmail,
  numPendingReceivedInvitations,
}) => {
  const profileLabel = isAuthenticated ? userEmail : 'My Profile';
  const profileDescription = isHubmapUser
    ? 'Verified HuBMAP member. Find information about your profile.'
    : 'Find information about your profile.';
  const ProfileIcon = isHubmapUser ? VerifiedIcon : UserIcon;

  const pendingInvitationsAlert =
    numPendingReceivedInvitations > 0 ? (
      <CenteredAlert severity="info" action={<Button href="/workspaces">View Invites</Button>} $marginBottom={10}>
        {`You have ${numPendingReceivedInvitations} pending workspace copy invitation${numPendingReceivedInvitations > 1 ? 's' : ''} to review and accept.`}
      </CenteredAlert>
    ) : null;

  return [
    {
      sectionTitle: 'Account',
      items: [
        {
          href: '/profile',
          label: profileLabel,
          description: profileDescription,
          icon: <ProfileIcon color="primary" />,
        },
      ],
    },
    {
      sectionTitle: 'Personal Space',
      items: [
        pendingInvitationsAlert,
        {
          href: '/my-lists',
          label: 'My Lists',
          description: 'Find your bookmarks and lists.',
          icon: <entityIconMap.Collection color="primary" />,
        },
        {
          href: '/workspaces',
          label: 'My Workspaces',
          description: 'Find your workspaces.',
          icon: <entityIconMap.Workspace color="primary" />,
          endIcon: <NotificationBell numNotifications={numPendingReceivedInvitations} />,
        },
      ],
    },
    <AuthButton key="auth-button" isAuthenticated={isAuthenticated} />,
  ];
};

export const mobileMenuLinks = (enableFilesSearch = false) =>
  dataLinks(enableFilesSearch).concat(<DrawerTitle>Resources</DrawerTitle>, toolsAndAppsLinks);
