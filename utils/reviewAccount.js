const crypto = require("crypto");

const pool = require("../database/db");

const { isConfiguredAdmin } = require("./adminEmails");

/*
 * App store review account.
 *
 * Google Play (and Apple) reviewers have to sign in, but they cannot read
 * the one-time code BladderSense emails out. Setting both variables turns
 * on a single review account that signs in with a fixed code instead:
 *
 *   REVIEW_ACCOUNT_EMAIL=review@bladdersense.com
 *   REVIEW_ACCOUNT_CODE=123456          (exactly 6 digits)
 *
 * The account is created (already verified) when the server starts, it
 * never receives email (no login codes, reminders or reports), and it is
 * never an admin. Leave either variable unset to turn the account off.
 * Change the code after review if you want to close access.
 */
const getReviewAccount = () => {
    const email = (process.env.REVIEW_ACCOUNT_EMAIL || "")
        .trim()
        .toLowerCase();

    const code = (process.env.REVIEW_ACCOUNT_CODE || "").trim();

    if (!email || !/^\d{6}$/.test(code)) {
        return null;
    }

    // Never give a fixed code to an account with admin access.
    if (isConfiguredAdmin(email)) {
        return null;
    }

    return { email, code };
};


const isReviewAccount = (email) => {
    const account = getReviewAccount();

    return !!account &&
        String(email || "").trim().toLowerCase() === account.email;
};


// Create the review account on startup if it does not exist yet.
const ensureReviewAccount = async () => {
    if ((process.env.REVIEW_ACCOUNT_EMAIL || process.env.REVIEW_ACCOUNT_CODE) &&
        !getReviewAccount()) {
        console.warn(
            "Review account disabled: set REVIEW_ACCOUNT_EMAIL and a 6-digit REVIEW_ACCOUNT_CODE (the email must not be in ADMIN_EMAILS)."
        );
        return;
    }

    const account = getReviewAccount();

    if (!account) {
        return;
    }

    try {
        const result = await pool.query(
            `
            INSERT INTO users (
                id,
                first_name,
                last_name,
                email,
                email_verified
            )
            VALUES ($1, $2, $3, $4, TRUE)
            ON CONFLICT (email) DO UPDATE
                SET email_verified = TRUE,
                    is_admin = FALSE
            RETURNING (xmax = 0) AS created
            `,
            [crypto.randomUUID(), "App", "Reviewer", account.email]
        );

        console.log(
            result.rows[0]?.created
                ? `Created review account ${account.email}`
                : `Review account ${account.email} is ready`
        );

    } catch (error) {
        console.error("Failed to set up review account:", error);
    }
};


module.exports = {
    getReviewAccount,
    isReviewAccount,
    ensureReviewAccount
};
