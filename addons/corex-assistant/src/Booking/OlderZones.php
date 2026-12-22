<?php

/**
 * @package Corex\Assistant
 */

declare(strict_types=1);

namespace Corex\Assistant\Booking;

defined('ABSPATH') || exit;

/**
 * The older zone names browsers still report, and the listed zone each one is (spec 129, FR-024).
 *
 * Chrome in India says `Asia/Calcutta`. PHP reads that name on some servers and not on others: Debian and
 * Ubuntu ship the older names in a package of their own (`tzdata-legacy`). So the names are translated here,
 * not asked of the server. These are every zone ICU 78 (Chrome, Safari, Node) reports under a name PHP does not
 * list; ICU never renames a zone, so the table only grows if a listed zone is renamed again.
 */
final class OlderZones
{
    private const CURRENT = [
        'Africa/Asmera' => 'Africa/Nairobi',
        'America/Buenos_Aires' => 'America/Argentina/Buenos_Aires',
        'America/Catamarca' => 'America/Argentina/Catamarca',
        'America/Coral_Harbour' => 'America/Panama',
        'America/Cordoba' => 'America/Argentina/Cordoba',
        'America/Godthab' => 'America/Nuuk',
        'America/Indianapolis' => 'America/Indiana/Indianapolis',
        'America/Jujuy' => 'America/Argentina/Jujuy',
        'America/Louisville' => 'America/Kentucky/Louisville',
        'America/Mendoza' => 'America/Argentina/Mendoza',
        'Asia/Calcutta' => 'Asia/Kolkata',
        'Asia/Katmandu' => 'Asia/Kathmandu',
        'Asia/Rangoon' => 'Asia/Yangon',
        'Asia/Saigon' => 'Asia/Ho_Chi_Minh',
        'Atlantic/Faeroe' => 'Atlantic/Faroe',
        'Europe/Kiev' => 'Europe/Kyiv',
        'Pacific/Enderbury' => 'Pacific/Kanton',
        'Pacific/Ponape' => 'Pacific/Guadalcanal',
        'Pacific/Truk' => 'Pacific/Port_Moresby',
    ];

    /** The listed zone an older name is; any other name as it was given. */
    public static function current(string $zone): string
    {
        return self::CURRENT[$zone] ?? $zone;
    }
}
