import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';

import { cleanup, render, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Avatar } from '.';

const AvatarTest = (props: Avatar.Root.Props) => {
    return <Avatar.Root {...props} />;
};

describe('Avatar', () => {
    const renderInAvatar = (node: ReactElement) =>
        render(
            <Avatar.Root alt="User" src="https://example.com/user.png">
                {node}
            </Avatar.Root>,
        );

    describeConformance(<Avatar.Root alt="User" />, () => ({
        refInstanceof: HTMLSpanElement,
    }));
    describeConformance(<Avatar.FallbackPrimitive />, () => ({
        refInstanceof: HTMLSpanElement,
        render: (node) => render(<Avatar.Root alt="User">{node}</Avatar.Root>),
    }));

    describe('Avatar.ImagePrimitive', () => {
        class LoadedImage extends EventTarget {
            src = '';
            complete = true;
            naturalWidth = 1;
        }

        let previousImage: typeof window.Image;

        beforeAll(() => {
            previousImage = window.Image;
            (window.Image as unknown) = LoadedImage;
        });

        afterAll(() => {
            window.Image = previousImage;
        });

        describeConformance(<Avatar.ImagePrimitive />, () => ({
            refInstanceof: HTMLImageElement,
            render: renderInAvatar,
        }));
    });

    const originalGlobalImage = window.Image;

    beforeAll(() => {
        (window.Image as unknown) = MockImage;
    });

    afterAll(() => {
        window.Image = originalGlobalImage;
        vi.restoreAllMocks();
    });

    afterEach(cleanup);

    beforeEach(() => {
        cache.clear();
    });

    it('should have no a11y violations', async () => {
        const imageAlt = 'Avatar Image';

        const rendered = render(<AvatarTest alt={imageAlt} />);
        const result = await axe(rendered.container);

        expect(result).toHaveNoViolations();
    });

    it('should not render the image when no src is provided', () => {
        const alt = 'Avatar Image';

        const rendered = render(<AvatarTest alt={alt} />);
        const image = rendered.queryByRole('img');

        expect(image).not.toBeInTheDocument();
    });

    it('should render the fallback when no src is provided', () => {
        const alt = 'Avatar Image';

        const rendered = render(<AvatarTest alt={alt} />);
        const fallback = rendered.queryByText(alt[0].toUpperCase());

        expect(fallback).toBeInTheDocument();
    });

    it('should render only fallback initially', () => {
        const src = 'https://cdn.mos.cms.futurecdn.net/yuenhhyDC6DR5rv6KQNxu5.png';
        const alt = 'Avatar Image';

        const rendered = render(<AvatarTest src={src} alt={alt} />);
        const image = rendered.queryByRole('img');
        const fallback = rendered.queryByText(alt.charAt(0).toUpperCase());

        expect(image).not.toBeInTheDocument();
        expect(fallback).toBeInTheDocument();
    });

    it('should render the image after it has loaded', async () => {
        const src = 'https://cdn.mos.cms.futurecdn.net/yuenhhyDC6DR5rv6KQNxu5.png';
        const alt = 'Avatar Image';

        const rendered = render(<AvatarTest src={src} alt={alt} />);
        const image = await rendered.findByRole('img');

        expect(image).toBeInTheDocument();

        await waitFor(() => {
            expect(rendered.queryByText(alt.charAt(0).toUpperCase())).not.toBeInTheDocument();
        });
    });

    it('should have alternative text on the image', async () => {
        const src = 'https://cdn.mos.cms.futurecdn.net/yuenhhyDC6DR5rv6KQNxu5.png';
        const alt = 'Avatar Image';

        const rendered = render(<AvatarTest src={src} alt={alt} />);
        const image = await rendered.findByRole('img');

        expect(image).toHaveAttribute('alt', alt);
    });

    it('should render no img and one fallback span initially when children contain ImagePrimitive and FallbackPrimitive', () => {
        const alt = 'Vapor';

        const rendered = render(
            <Avatar.Root alt={alt}>
                <Avatar.ImagePrimitive />
                <Avatar.FallbackPrimitive>V</Avatar.FallbackPrimitive>
            </Avatar.Root>,
        );

        const images = rendered.queryAllByRole('img');
        const fallbacks = rendered.queryAllByText('V');

        expect(images).toHaveLength(0); // the image should not be rendered initially
        expect(fallbacks).toHaveLength(1); // the fallback should be rendered initially
    });

    it('should not double-render primitives when using children composition', async () => {
        const src = 'https://cdn.mos.cms.futurecdn.net/yuenhhyDC6DR5rv6KQNxu5.png';
        const alt = 'Vapor';

        const rendered = render(
            <Avatar.Root src={src} alt={alt}>
                <Avatar.ImagePrimitive />
                <Avatar.FallbackPrimitive>V</Avatar.FallbackPrimitive>
            </Avatar.Root>,
        );

        const images = await rendered.findAllByRole('img');
        expect(images).toHaveLength(1);
    });

    it('can handle changing src', async () => {
        const src = 'https://cdn.mos.cms.futurecdn.net/yuenhhyDC6DR5rv6KQNxu5.png';
        const src2 = 'https://cdn.kinocheck.com/i/c6b9vau1yd.jpg';
        const alt = 'Avatar Image';
        const fallbackText = alt.charAt(0).toUpperCase();
        let image: HTMLElement | null = null;

        const rendered = render(<AvatarTest src={src} alt={alt} />);

        expect(rendered.queryByRole('img')).not.toBeInTheDocument();
        expect(rendered.queryByText(fallbackText)).toBeInTheDocument();

        image = await rendered.findByRole('img');
        expect(image).toBeInTheDocument();
        await waitFor(() => {
            expect(rendered.queryByText(fallbackText)).not.toBeInTheDocument();
        });

        /** change image source */
        rendered.rerender(<AvatarTest src={src2} alt={alt} />);

        await waitFor(() => expect(rendered.queryByRole('img')).not.toBeInTheDocument());
        expect(rendered.queryByText(fallbackText)).toBeInTheDocument();

        image = await rendered.findByRole('img');
        expect(image).toBeInTheDocument();

        await waitFor(() => {
            expect(rendered.queryByText(fallbackText)).not.toBeInTheDocument();
        });
    });
});

const AvatarFallbackTest = (props: Avatar.Root.Props) => {
    return <Avatar.Root {...props} />;
};

describe('Avatar.Fallback', () => {
    it('should render the fallback content', () => {
        const rendered = render(<AvatarFallbackTest alt="Avatar Image" />);
        const fallback = rendered.getByText('A');

        expect(fallback).toBeInTheDocument();
    });

    // delay만큼 기다린 후에 fallback이 렌더링되는지 확인하는 테스트
    it('should render the fallback after a delay', async () => {
        const alt = 'Avatar Image';
        const delay = 300;
        const rendered = render(<AvatarFallbackTest alt={alt} delay={delay} />);
        let fallback: HTMLElement | null;

        fallback = rendered.queryByText(alt.charAt(0).toUpperCase());
        expect(fallback).not.toBeInTheDocument();

        fallback = await rendered.findByText(alt.charAt(0).toUpperCase());
        expect(fallback).toBeInTheDocument();
    });

    describe('background color', () => {
        const getFallbackColor = (container: HTMLElement) =>
            container
                .querySelector('[style*="fallback-background-color"]')
                ?.getAttribute('style')
                ?.match(/color-([a-z]+)-500/)?.[1];

        // Feed a different value on every call so any Math.random() usage changes the color.
        const mockShiftingRandom = () => {
            let call = 0;
            return vi.spyOn(Math, 'random').mockImplementation(() => (call++ * 0.37) % 1);
        };

        afterEach(() => {
            vi.restoreAllMocks();
        });

        it('should keep the same color across re-renders when alt is empty', () => {
            mockShiftingRandom();

            const rendered = render(<AvatarFallbackTest alt="" />);
            const initial = getFallbackColor(rendered.container);

            for (let i = 0; i < 6; i++) {
                rendered.rerender(<AvatarFallbackTest alt="" />);
                expect(getFallbackColor(rendered.container)).toBe(initial);
            }
        });

        it('should keep the same color across re-renders when alt is omitted', () => {
            mockShiftingRandom();

            const rendered = render(<AvatarFallbackTest />);
            const initial = getFallbackColor(rendered.container);

            for (let i = 0; i < 6; i++) {
                rendered.rerender(<AvatarFallbackTest />);
                expect(getFallbackColor(rendered.container)).toBe(initial);
            }
        });

        it('should hydrate without mismatch when alt is empty', () => {
            mockShiftingRandom();
            const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

            const container = document.body.appendChild(document.createElement('div'));
            container.innerHTML = renderToString(<AvatarFallbackTest alt="" />);

            render(<AvatarFallbackTest alt="" />, { container, hydrate: true });

            expect(consoleError).not.toHaveBeenCalled();
        });

        it.each([
            ['Max', 'violet'],
            ['Noah', 'red'],
            ['vapor', 'red'],
            ['Alice', 'pink'],
            ['홍길동', 'blue'],
            ['김구름', 'grape'],
            ['goorm', 'green'],
        ])('should map alt "%s" to %s', (alt, color) => {
            const rendered = render(<AvatarFallbackTest alt={alt} />);

            expect(getFallbackColor(rendered.container)).toBe(color);
        });
    });
});

/* -----------------------------------------------------------------------------------------------*/

const cache = new Set<string>();
const DELAY = 300;

class MockImage extends EventTarget {
    _src: string = '';

    constructor() {
        super();
        return this;
    }

    get src() {
        return this._src;
    }

    set src(src: string) {
        if (!src) {
            return;
        }
        this._src = src;
        this.onSrcChange();
    }

    get complete() {
        return !this.src || cache.has(this.src);
    }

    get naturalWidth() {
        return this.complete ? 300 : 0;
    }

    onSrcChange() {
        setTimeout(() => {
            this.dispatchEvent(new Event('load'));
            cache.add(this.src);
        }, DELAY);
    }
}
