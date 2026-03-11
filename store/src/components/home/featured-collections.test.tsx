import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/test-utils';
import { FeaturedCollections } from './featured-collections';

const mockCollections = [
  {
    id: 'col-1',
    name: 'Summer Collection',
    slug: 'summer-collection',
    description: 'Hot summer items',
  },
  {
    id: 'col-2',
    name: 'Winter Collection',
    slug: 'winter-collection',
    description: 'Warm winter items',
  },
  { id: 'col-3', name: 'New Arrivals', slug: 'new-arrivals', description: null },
];

vi.mock('urql', () => ({
  gql: (strings: TemplateStringsArray) => ({ kind: 'Document', definitions: [] }),
  useQuery: () => [
    {
      data: {
        collections: {
          edges: mockCollections.map((c) => ({ node: c, cursor: c.id })),
          pageInfo: { hasNextPage: false, endCursor: null },
          totalCount: mockCollections.length,
        },
      },
      fetching: false,
      error: null,
    },
  ],
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('FeaturedCollections', () => {
  it('renders featured collections heading', () => {
    render(<FeaturedCollections />);
    expect(screen.getByText(/home\.featuredCollections/)).toBeInTheDocument();
  });

  it('renders collection names', () => {
    render(<FeaturedCollections />);
    expect(screen.getByText('Summer Collection')).toBeInTheDocument();
    expect(screen.getByText('Winter Collection')).toBeInTheDocument();
    expect(screen.getByText('New Arrivals')).toBeInTheDocument();
  });

  it('renders collection descriptions', () => {
    render(<FeaturedCollections />);
    expect(screen.getByText('Hot summer items')).toBeInTheDocument();
    expect(screen.getByText('Warm winter items')).toBeInTheDocument();
  });

  it('collection cards link to collection pages', () => {
    render(<FeaturedCollections />);
    const link = screen.getByText('Summer Collection').closest('a');
    expect(link).toHaveAttribute('href', expect.stringContaining('/collections/summer-collection'));
  });

  it('renders view all link', () => {
    render(<FeaturedCollections />);
    const links = screen.getAllByRole('link');
    const viewAll = links.find((l) => l.getAttribute('href')?.endsWith('/collections'));
    expect(viewAll).toBeDefined();
  });

  it('renders section element', () => {
    render(<FeaturedCollections />);
    const section = document.querySelector('section');
    expect(section).toBeInTheDocument();
  });

  it('renders grid layout', () => {
    render(<FeaturedCollections />);
    const grid = document.querySelector('.grid');
    expect(grid).toBeInTheDocument();
  });

  it('renders all three mock collections', () => {
    render(<FeaturedCollections />);
    const collectionNames = ['Summer Collection', 'Winter Collection', 'New Arrivals'];
    for (const name of collectionNames) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
  });
});
