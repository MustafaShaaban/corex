<?php

/**
 * @package Corex\Guides
 */

declare(strict_types=1);

namespace Corex\Guides\Corex;

defined('ABSPATH') || exit;

use Corex\Guides\Corex\Guides\EverydayScreenGuides;
use Corex\Guides\Corex\Guides\OrientationGuide;
use Corex\Guides\Corex\Guides\SettingsGuide;
use Corex\Guides\Corex\Guides\SpecialistScreenGuides;
use Corex\Guides\Guide;
use Corex\Guides\GuideScreenshot;
use Corex\Guides\GuideStep;
use Corex\Guides\GuideTopic;

/**
 * Corex's own guides, for the person handed a finished site (spec 084, from spec 082's content).
 *
 * Written for somebody who did not build this and does not want to learn a framework — the audience
 * spec 082 identified: they want to answer a message, publish a post, or find out why a page is
 * slow. Every step names the control it means and says what should happen, so a reader can tell
 * whether it worked without asking anybody.
 *
 * **Each guide names the capability it needs**, so a contributor who cannot open the Submissions
 * inbox is never shown instructions for it. Registered through the same public seam a site plugin
 * uses, so the seam is exercised by the framework and cannot rot unnoticed.
 *
 * Spec 094 widened this from four guides to ten, and spec 096 to sixteen — every CoreX admin screen.
 * The guides added there live under `Guides/` rather than in this one: sixteen inline would be a
 * file nobody reads to change one step. This class is now the composition point and the four
 * original guides; anything new goes in its own file.
 *
 * @see \Corex\Guides\GuideRegistry
 */
final class CorexGuides
{
    /**
     * @return list<Guide>
     */
    public static function all(): array
    {
        return [
            // Orientation first, by `ordered(1)` as well as by position: it is the guide for
            // somebody who does not yet know which of the others they want.
            OrientationGuide::guide(),
            SettingsGuide::guide(),
            ...EverydayScreenGuides::all(),
            ...SpecialistScreenGuides::all(),
            self::submissions(),
            self::publishing(),
            self::email(),
            self::performance(),
        ];
    }

    private static function submissions(): Guide
    {
        return Guide::for('corex-submissions', __('Reading and answering messages', 'corex'))
            ->withSummary(__('Everything sent through a form on your site arrives in one inbox, where you can read it, reply, and mark it dealt with.', 'corex'))
            ->inSection('communication')
            ->onScreen('admin.php?page=corex-submissions')
            ->requiring('corex_manage_submissions')
            ->ordered(10)
            ->withTopic(GuideTopic::for(
                'read',
                __('Read a message somebody sent you', 'corex'),
                __('New form submissions appear at the top of the list.', 'corex'),
                [
                    new GuideStep(
                        __('In the Corex menu, choose Inbox.', 'corex'),
                        __('The inbox opens, listing every message with the newest first.', 'corex'),
                        screenshot: new GuideScreenshot('submissions-inbox', __('The Inbox listing recent messages.', 'corex')),
                    ),
                    new GuideStep(
                        __('Select a row.', 'corex'),
                        __('A panel opens over the list with who sent it, everything they filled in, and what became of the emails about it.', 'corex'),
                    ),
                    new GuideStep(
                        __('Use Previous submission and Next submission to go on without closing the panel.', 'corex'),
                        __('They follow the list as you filtered it. A reply you are writing is kept as your draft.', 'corex'),
                    ),
                ],
            ))
            ->withTopic(GuideTopic::for(
                'reply',
                __('Reply to somebody', 'corex'),
                __('A reply is sent from your site as a designed email, and is kept with the message it answers.', 'corex'),
                [
                    new GuideStep(
                        __('Open the message and find Reply.', 'corex'),
                        __('When a reply would not be delivered from this site, a line above the box says so and what has to change.', 'corex'),
                    ),
                    new GuideStep(
                        __('Write the subject and the message.', 'corex'),
                        __('The subject starts as "Re:" and the name of the form the person filled in; keep it or write your own. The buttons above the message make text bold or italic, start a bulleted or a numbered list, and add a link. Each has a keyboard shortcut, shown when you point at it. Colours, fonts and pictures come from the email design of the site, so they are not offered here.', 'corex'),
                    ),
                    new GuideStep(
                        __('Leave it and come back, if you need to.', 'corex'),
                        __('What you have written is kept as your draft for that message, and is there when you open it again, on any computer. Nobody else sees it. Discard draft empties the box and removes it.', 'corex'),
                    ),
                    new GuideStep(
                        __('Choose how it is sent, where you are asked.', 'corex'),
                        __('When the person was already sent an email about this message, such as a confirmation or an earlier reply, your reply can arrive under it in their mail program, or as a new email. Where there is no earlier email on record, it is a new email.', 'corex'),
                    ),
                    new GuideStep(
                        __('Choose Preview.', 'corex'),
                        __('You see the email as it will be sent, at the width of a wide screen or of a phone, with its plain-text version below.', 'corex'),
                    ),
                    new GuideStep(
                        __('Choose Send reply.', 'corex'),
                        __('The panel says what happened to the reply. It is then listed on the message with who sent it and when, so anybody else looking at it can see it was answered.', 'corex'),
                    ),
                ],
            ))
            ->withTopic(GuideTopic::for(
                'export',
                __('Export messages to a spreadsheet', 'corex'),
                '',
                [
                    new GuideStep(
                        __('Filter the list down to what you want, then choose Export.', 'corex'),
                        __('Choose what to export, the columns and the format. The file is saved when it is ready.', 'corex'),
                        warning: __('The file contains personal information people sent you. It is recorded in the audit log, and how you store it is your responsibility under your privacy policy.', 'corex'),
                    ),
                ],
            ))
            ->withTopic(GuideTopic::for(
                'remove',
                __('Remove a message, or the person in it', 'corex'),
                __('Both are at the foot of the panel. Move to trash can be undone. Anonymize cannot.', 'corex'),
                [
                    new GuideStep(
                        __('Choose Move to trash to take the message out of the inbox.', 'corex'),
                        __('It is listed under Trash, where you can restore it.', 'corex'),
                    ),
                    new GuideStep(
                        __('Choose Anonymize when somebody asks to be forgotten and you want to keep the count.', 'corex'),
                        __('Who sent it and what they said are removed. The form, the date, the status and the owner stay.', 'corex'),
                        warning: __('This cannot be undone. Files you exported earlier may still hold the message.', 'corex'),
                    ),
                ],
            ));
    }

    private static function publishing(): Guide
    {
        return Guide::for('corex-publishing', __('Publishing a post', 'corex'))
            ->withSummary(__('Write a post, choose where it appears, and publish it — or schedule it for later.', 'corex'))
            ->inSection('content')
            ->onScreen('edit.php')
            ->requiring('publish_posts')
            ->ordered(10)
            ->withTopic(GuideTopic::for(
                'write',
                __('Write and publish', 'corex'),
                '',
                [
                    new GuideStep(
                        __('Choose Posts, then Add Post.', 'corex'),
                        __('The editor opens with an empty post.', 'corex'),
                    ),
                    new GuideStep(
                        __('Type a title, then write the body below it.', 'corex'),
                        __('Your work is saved as a draft automatically as you write.', 'corex'),
                    ),
                    new GuideStep(
                        __('In the sidebar, pick at least one category.', 'corex'),
                        __('The post will appear in that category’s listing once published.', 'corex'),
                    ),
                    new GuideStep(
                        __('Choose Publish, then confirm.', 'corex'),
                        __('The post becomes visible on your site immediately.', 'corex'),
                        warning: __('Publishing makes the post public straight away. If it is not ready, use Save draft instead, or set a date under Publish to schedule it.', 'corex'),
                    ),
                ],
            ));
    }

    private static function email(): Guide
    {
        return Guide::for('corex-email', __('Checking whether an email was sent', 'corex'))
            ->withSummary(__('When somebody says they did not get an email, this is where you find out what actually happened.', 'corex'))
            ->inSection('communication')
            ->onScreen('admin.php?page=corex-email-studio')
            ->requiring('corex_manage_email')
            ->ordered(20)
            ->withTopic(GuideTopic::for(
                'check',
                __('Find out what happened to an email', 'corex'),
                __('Your site records every message it tried to send.', 'corex'),
                [
                    new GuideStep(
                        __('In the Corex menu, choose Email, then the Delivery tab.', 'corex'),
                        __('A list of recent messages appears, each with what happened to it.', 'corex'),
                        screenshot: new GuideScreenshot('email-delivery', __('The delivery log on the Email screen.', 'corex')),
                    ),
                    new GuideStep(
                        __('Find the message by the recipient’s address.', 'corex'),
                        __('Sent means your site handed it over successfully. Failed means it did not, and the reason is shown beside it.', 'corex'),
                    ),
                    new GuideStep(
                        __('If it says Sent but the person still has not received it, ask them to check their spam folder.', 'corex'),
                        __('Your site cannot see what happens after a message leaves it — Sent is the last thing it can honestly report.', 'corex'),
                    ),
                ],
            ));
    }

    private static function performance(): Guide
    {
        return Guide::for('corex-performance', __('Finding out why a page is slow', 'corex'))
            ->withSummary(__('Your site measures its own speed. When something feels slow, this tells you whether it is and where the time goes.', 'corex'))
            ->inSection('operations')
            ->onScreen('admin.php?page=corex-insights')
            // Whoever can open the screen, the reader of CoreX screens among them (spec 117, FR-013).
            ->requiring('corex_view_screens')
            ->ordered(10)
            ->withTopic(GuideTopic::for(
                'diagnose',
                __('Check whether a page is actually slow', 'corex'),
                '',
                [
                    new GuideStep(
                        __('In the Corex menu, choose Performance.', 'corex'),
                        __('Recent page timings appear, slowest first.', 'corex'),
                    ),
                    new GuideStep(
                        __('Look at the slowest entries and note what they have in common.', 'corex'),
                        __('One slow page usually points at that page’s content; every page being slow points at the site or the server.', 'corex'),
                    ),
                    new GuideStep(
                        __('If everything is slow, open Security & mode and check the cache status.', 'corex'),
                        __('A cache that is off or empty explains site-wide slowness more often than anything else.', 'corex'),
                    ),
                ],
            ));
    }
}
