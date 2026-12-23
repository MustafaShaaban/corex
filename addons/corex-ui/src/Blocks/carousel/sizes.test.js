/**
 * Jest: a carousel's sizes in the editor (spec 149 slice 3; FR-020, FR-021, FR-021a, FR-029). The cases are those of the
 * page's side (`tests/Unit/Ui/CarouselSizesTest.php`), so the canvas and the page cannot part.
 */
import cases from '../../../../../tests/Fixtures/Blocks/carousel-sizes.json';
import { rootOf, sizesOf } from './sizes';

test.each( cases )(
	'FR-020, FR-021, FR-029: $name',
	( { attributes, total, classes, style } ) => {
		const perView = attributes.perView ?? 1;

		expect( rootOf( attributes, total ) ).toEqual( {
			className: [
				'corex-carousel',
				`corex-carousel--per-${ perView }`,
				...classes,
			].join( ' ' ),
			style,
		} );
	}
);

test( 'keeps the slides in view between 1 and 6, as the page does', () => {
	expect( sizesOf( { perView: 0 } ).perView ).toBe( 1 );
	expect( sizesOf( { perView: 9 } ).perView ).toBe( 6 );
	expect( sizesOf( {} ).perView ).toBe( 1 );
} );

test( 'FR-021: a saved carousel shows its count on every screen, and one set to fit takes the table', () => {
	expect( sizesOf( { perView: 4 } ) ).toMatchObject( {
		tablet: 4,
		phone: 4,
	} );
	expect( sizesOf( { perView: 4, fitScreen: true } ) ).toMatchObject( {
		tablet: 3,
		phone: 1,
	} );
} );
