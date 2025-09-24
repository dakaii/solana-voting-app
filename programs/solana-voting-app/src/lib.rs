use anchor_lang::prelude::*;

declare_id!("EjYN2Ln3cU82dMu7B7Xyni1ht2uexVT2LSkvAZT3ckqo");

#[program]
pub mod solana_voting_app {
    use super::*;

    pub fn initialize_poll(ctx: Context<InitializePoll>, candidates: Vec<String>) -> Result<()> {
        let poll = &mut ctx.accounts.poll;
        poll.candidates = candidates;
        poll.votes = vec![0u64; poll.candidates.len()];
        poll.authority = *ctx.accounts.authority.key;
        Ok(())
    }

    pub fn vote(ctx: Context<Vote>, candidate_index: u64) -> Result<()> {
        let poll = &mut ctx.accounts.poll;
        let voter = &ctx.accounts.voter;
        
        if poll.voters.contains(&voter.key()) {
            return Err(ErrorCode::AlreadyVoted.into());
        }
        
        if (candidate_index as usize) < poll.votes.len() {
            poll.votes[candidate_index as usize] += 1;
            poll.voters.push(voter.key());
            Ok(())
        } else {
            Err(ErrorCode::InvalidCandidate.into())
        }
    }

    pub fn get_votes(ctx: Context<GetVotes>) -> Result<Vec<u64>> {
        let poll = &ctx.accounts.poll;
        Ok(poll.votes.clone())
    }
}

#[derive(Accounts)]
pub struct InitializePoll<'info> {
    #[account(init, payer = authority, space = 8 + 32 + 4 + (32 * 50) + 4 + (8 * 50) + 4 + (32 * 100))]
    pub poll: Account<'info, Poll>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Vote<'info> {
    #[account(mut)]
    pub poll: Account<'info, Poll>,
    pub voter: Signer<'info>,
}

#[derive(Accounts)]
pub struct GetVotes<'info> {
    pub poll: Account<'info, Poll>,
}

#[account]
pub struct Poll {
    pub authority: Pubkey,
    pub candidates: Vec<String>,
    pub votes: Vec<u64>,
    pub voters: Vec<Pubkey>,
}

#[error_code]
pub enum ErrorCode {
    #[msg("Invalid candidate index")]
    InvalidCandidate,
    #[msg("User has already voted")]
    AlreadyVoted,
}