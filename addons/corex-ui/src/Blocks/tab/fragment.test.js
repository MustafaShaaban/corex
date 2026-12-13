/**
 * Jest: a tab's address fragment (spec 136 slice 6a, FR-033). The same rule as
 * `TabFragments::fragmentOf()` on the page (`tests/Unit/Ui/TabRendererTest.php` holds the same
 * cases): letters, marks and digits of any script kept, other runs one hyphen, lower case.
 */
import { fragmentOf, labelChange } from './fragment';

describe( 'FR-033: a fragment keeps the letters of any script', () => {
	test.each( [
		[ 'English, lower case', 'Overview', 'overview' ],
		[ 'spaces to hyphens', '  Our   Plans ', 'our-plans' ],
		[ 'punctuation dropped', 'FAQ & help?', 'faq-help' ],
		[ 'digits kept', 'Plan 2026', 'plan-2026' ],
		[ 'Arabic', 'الأسعار والخطط', 'الأسعار-والخطط' ],
		[ 'Arabic with its marks', 'مُقدّمة', 'مُقدّمة' ],
		[ 'a script with case', 'ÜBERSICHT Größe', 'übersicht-größe' ],
		[ 'markup and entities', '<em>Q&amp;A</em>', 'q-a' ],
		[ 'nothing left', '???', '' ],
		[ 'no label at all', undefined, '' ],
	] )( '%s', ( _case, label, fragment ) => {
		expect( fragmentOf( label ) ).toBe( fragment );
	} );
} );

describe( 'FR-033: made from the label when first typed, kept when the label changes later', () => {
	test( 'while the tab is new, typing its label sets its fragment too', () => {
		expect( labelChange( 'Pricing', true ) ).toEqual( {
			label: 'Pricing',
			fragment: 'pricing',
		} );
		expect( labelChange( 'الأسعار', true ) ).toEqual( {
			label: 'الأسعار',
			fragment: 'الأسعار',
		} );
	} );

	test( 'once the tab has been left, a new label keeps the fragment', () => {
		expect( labelChange( 'Plans and prices', false ) ).toEqual( {
			label: 'Plans and prices',
		} );
	} );
} );
