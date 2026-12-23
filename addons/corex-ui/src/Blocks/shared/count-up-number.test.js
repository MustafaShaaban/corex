/**
 * Jest: the number in a figure that counts up (spec 149 slice 5, User Story 4; FR-041, FR-042): which values are a number
 * with an optional prefix and suffix, and what each shows on the way. A value that could be read two ways does not
 * count.
 */
import { LONGEST, numberIn, signed } from './count-up-number';

// What the figure shows at a share of its count, prefix and suffix with it; `null` where it does not count.
const at = ( text, progress, group = ',' ) => {
	const found = numberIn( text, () => group );

	return (
		found &&
		signed( text.slice( 0, found.start ), found.at( progress ) ) +
			text.slice( found.end )
	);
};

const NBSP = '\u00a0';
const THIN = '\u2009';
const NARROW = '\u202f';

describe( 'FR-042: a number keeps its prefix, suffix, decimals, grouping and digits', () => {
	test.each( [
		// The value, its first frame, half way, its last frame.
		[ '120+', '0+', '60+', '120+' ],
		[ '1,300+', '0+', '650+', '1,300+' ],
		[ '2,600,000', '0', '1,300,000', '2,600,000' ],
		[ '1300', '0', '650', '1300' ],
		[ '9', '0', '5', '9' ],
		[ '99.9%', '0.0%', '50.0%', '99.9%' ],
		[ '$2.5M', '$0.0M', '$1.3M', '$2.5M' ],
		[ 'US$ 1,300.50', 'US$ 0.00', 'US$ 650.25', 'US$ 1,300.50' ],
		[ '0.125', '0.000', '0.063', '0.125' ],
		// Nothing is "minus zero": the sign comes with the first number below it.
		[ '-5', '0', '-3', '-5' ],
		[ '−0.5%', '0.0%', '−0.3%', '−0.5%' ],
		[ '-$5', '$0', '-$3', '-$5' ],
		[ '-٥', '٠', '-٣', '-٥' ],
		[ '~50 km²', '~0 km²', '~25 km²', '~50 km²' ],
		[ '24h', '0h', '12h', '24h' ],
		// Three letters at most, after the number and before a currency's sign.
		[ '$5k/mo', '$0k/mo', '$3k/mo', '$5k/mo' ],
		[ 'AUD$5', 'AUD$0', 'AUD$3', 'AUD$5' ],
		[ ' 50 % ', ' 0 % ', ' 25 % ', ' 50 % ' ],
		[ "1'300", '0', '650', "1'300" ],
		[ '1 300', '0', '650', '1 300' ],
		[ `1${ NBSP }300`, '0', '650', `1${ NBSP }300` ],
		[ `1${ THIN }300`, '0', '650', `1${ THIN }300` ],
		[
			`2${ NARROW }600,5`,
			'0,0',
			`1${ NARROW }300,3`,
			`2${ NARROW }600,5`,
		],
		[ '1.300.000', '0', '650.000', '1.300.000' ],
		[ '1.300,50', '0,00', '650,25', '1.300,50' ],
		[ '٩٩٫٩٪', '٠٫٠٪', '٥٠٫٠٪', '٩٩٫٩٪' ],
		[ '٢٬٦٠٠٬٠٠٠', '٠', '١٬٣٠٠٬٠٠٠', '٢٬٦٠٠٬٠٠٠' ],
		[ '+١٢٠', '+٠', '+٦٠', '+١٢٠' ],
		[ '١٫٣٠٠', '٠٫٠٠٠', '٠٫٦٥٠', '١٫٣٠٠' ],
		[ '١٢٠ ألف', '٠ ألف', '٦٠ ألف', '١٢٠ ألف' ],
		[ '۱۲۰', '۰', '۶۰', '۱۲۰' ],
	] )( '%s', ( value, first, half, last ) => {
		expect( [ 0, 0.5, 1 ].map( ( share ) => at( value, share ) ) ).toEqual(
			[ first, half, last ]
		);
	} );

	test( 'a huge number is counted digit by digit, never rounded or written with an exponent', () => {
		const huge = '123456789012345678901234567890';

		expect( at( huge, 0.5 ) ).toBe( '61728394506172839450617283945' );
		expect( at( huge, 1 ) ).toBe( huge );
	} );

	test( 'a number longer than any real figure is no number here, and is refused at once', () => {
		expect( at( '1'.repeat( LONGEST ), 0 ) ).toBe( '0' );
		expect( at( '1'.repeat( LONGEST + 1 ), 0 ) ).toBeNull();
		// The marks count too, and the length is read before anything else is.
		const groupOf = jest.fn();
		expect( numberIn( `1${ ',000'.repeat( 5000 ) }`, groupOf ) ).toBeNull();
		expect( groupOf ).not.toHaveBeenCalled();
	} );

	test( 'the count never goes past the value or back', () => {
		const shown = Array.from( { length: 101 }, ( _, step ) =>
			Number( at( '99.9', step / 100 ) )
		);

		expect( shown ).toEqual( [ ...shown ].sort( ( a, b ) => a - b ) );
		expect( Math.max( ...shown ) ).toBe( 99.9 );
	} );
} );

describe( 'FR-042: a point or a comma before three digits is read as the page’s language writes a number', () => {
	test.each( [
		[ '1,300', ',', '650' ],
		[ '1.300', '.', '650' ],
		[ '١,٣٠٠', ',', '٦٥٠' ],
	] )( '%s where thousands are parted by %s', ( value, group, half ) => {
		expect( at( value, 0.5, group ) ).toBe( half );
	} );

	test.each( [
		[ '1.300', ',' ],
		[ '1,300', '.' ],
		[ '1,300', NARROW ],
	] )(
		'%s does not count where they are parted by "%s"',
		( value, group ) => {
			expect( at( value, 0.5, group ) ).toBeNull();
		}
	);
} );

describe( 'FR-042, edge case: a value that is not clearly one number does not count', () => {
	test.each( [
		'',
		'   ',
		'Many',
		'0',
		'0%',
		'0.00',
		'007',
		'24/7',
		'2024-2026',
		'2024 2026',
		'1,2,3',
		'1.5.2',
		'1,30,000',
		'1,300 400',
		'12:30',
		'1/3',
		'2½',
		'10²',
		'.5',
		'Over 120 projects',
		'120 projects',
		'Top 10',
		'EGP 5M',
		'5 kilo',
		'$5k/min',
		'AAUD$5',
		'Q4',
		'B2B',
		'#1',
		'1st',
		'9 pm',
		'9 p.m.',
		'1٢0',
		'1٢300',
		'٩،٥',
		'٢٫٥٫١',
		// Two decimal signs, whatever stands between them.
		'١٫٣٠٠٫٤٠٠',
		'١٫٣٠٠,٥',
		'5\n000',
	] )( '%j', ( value ) => {
		expect( numberIn( value, () => ',' ) ).toBeNull();
	} );
} );
